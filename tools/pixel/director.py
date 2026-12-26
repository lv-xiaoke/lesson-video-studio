"""One storyboard, one DeerFlow turn in an ephemeral, read-only container."""

import json
import os
import re
import sys
import tempfile
import uuid
from pathlib import Path


def send(**fields):
    print("FILM " + json.dumps(fields, ensure_ascii=False), flush=True)


def main(check):
    import yaml

    data = {"model": "deepseek-flash", "key": "offline", "prompt": "check"} if check else json.load(sys.stdin)
    work = Path(tempfile.mkdtemp(dir="/tmp"))
    (work / "skills").mkdir()
    config = work / "config.yaml"
    extensions = work / "extensions_config.json"
    extensions.write_text("{}", encoding="utf-8")
    os.environ.update(
        DEER_FLOW_HOME=str(work / "home"),
        DEER_FLOW_CONFIG_PATH=str(config),
        DEER_FLOW_SKILLS_PATH=str(work / "skills"),
        DEER_FLOW_EXTENSIONS_CONFIG_PATH=str(extensions),
        DEEPSEEK_API_KEY=data.pop("key"),
    )
    os.chdir(work)
    spec = {
        "config_version": 70,
        "models": [{
            "name": "pixel-director",
            "display_name": "Pixel Director",
            "use": "deerflow.models.patched_deepseek:PatchedChatDeepSeek",
            "model": data["model"],
            "api_key": "$DEEPSEEK_API_KEY",
            "supports_thinking": True,
            "when_thinking_disabled": {"extra_body": {"thinking": {"type": "disabled"}}},
            "timeout": 115, "max_retries": 0, "max_tokens": 6500,
        }],
        "tools": [], "tool_groups": [],
        "sandbox": {"use": "deerflow.sandbox.local:LocalSandboxProvider"},
        **{k: {"enabled": False} for k in ("memory", "title", "summarization", "suggestions", "tool_search")},
        "llm_call": {"retry_max_attempts": 1},
        "authorization": {
            "enabled": True, "fail_closed": True, "default_role": "user",
            "provider": {
                "use": "deerflow.authz.rbac:RbacAuthorizationProvider",
                "config": {"roles": {"user": {
                    "tools": {"allow": []}, "skills": {"allow": []},
                    "models": {"allow": ["pixel-director"]}, "sandbox": {"allow": "*"},
                }}},
            },
        },
    }
    config.write_text(yaml.safe_dump(spec), encoding="utf-8")
    from deerflow.client import DeerFlowClient
    from langchain.agents.middleware import AgentMiddleware
    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
    from langgraph.checkpoint.memory import InMemorySaver

    class OneTurn(AgentMiddleware):
        calls = 0

        def wrap_model_call(self, request, handler):
            self.calls += 1
            if self.calls != 1:
                raise RuntimeError("one call only")
            safe = request.override(
                tools=[],
                messages=[HumanMessage(content=data["prompt"])],
                system_message=SystemMessage(content="你是知帧的动画导演。严格遵循分镜协议，仅返回一个合法 JSON 对象。"),
                model_settings={**request.model_settings, "response_format": {"type": "json_object"}},
            )
            if safe.tools:
                raise RuntimeError("tools disabled")
            if check:
                # Exercise the complete graph and snapshot extraction without an API call.
                return AIMessage(content='{"protocol_check":true}')
            return handler(safe)

    guard = OneTurn()
    client = DeerFlowClient(
        config_path=str(config), checkpointer=InMemorySaver(), model_name="pixel-director",
        thinking_enabled=False, subagent_enabled=False, available_skills=set(), middlewares=[guard],
    )
    os.environ.pop("DEEPSEEK_API_KEY", None)
    snapshot, usage = [], None
    for event in client.stream(data["prompt"], thread_id=str(uuid.uuid4())):
        if event.type == "values":
            snapshot = event.data.get("messages", [])
        elif event.type == "end":
            usage = event.data.get("usage")
    last = next(m for m in reversed(snapshot) if m.get("type") == "ai")
    if last.get("tool_calls") or guard.calls != 1:
        raise RuntimeError("unexpected turn")
    body = last["content"]
    if isinstance(body, list):
        body = "".join(s.get("text", "") for s in body if isinstance(s, dict) and s.get("type") == "text")
    value = json.loads(re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$", "", body.strip(), flags=re.I))
    if check:
        send(checked=value == {"protocol_check": True}, calls=guard.calls)
    else:
        send(value=value, usage=usage, calls=guard.calls)


if __name__ == "__main__":
    offline = "--check" in sys.argv
    try:
        main(offline)
    except Exception as exc:
        if offline:
            raise
        # No tracebacks, provider responses, prompt fragments or secrets in worker logs.
        send(failure=type(exc).__name__)
        sys.exit(1)
