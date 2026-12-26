import React from 'react';

const ink = '#171829';
const toast = '#de8754';
const cream = '#ffe0a0';
const teal = '#4c9c96';

export const px = (x: number, y: number, width: number, height: number, fill: string, opacity = 1) =>
  <rect x={x} y={y} width={width} height={height} fill={fill} opacity={opacity} />;

function Skyline({ frame }: { frame: number }) {
  return <g>
    {px(40, 26, 105, 65, '#16172c')}
    {px(44, 30, 97, 57, '#313550')}
    {px(44, 54, 97, 33, '#574e70')}
    {px(44, 65, 97, 22, '#89637d')}
    {px(44, 75, 97, 12, '#b18088')}
    <path d="M115 37h10v2h3v3h2v8h-2v3h-3v2h-10v-2h-3v-3h-2v-8h2v-3h3z" fill="#ffce91" />
    {px(114, 51, 13, 2, '#f0aa83')}
    {[49, 62, 78, 91, 103, 131, 136].map((x, i) =>
      <g key={x}>{px(x, 35 + i * 9 % 26, 1 + i % 2, 1, '#edd2b2', i % 2 ? 0.85 : 0.46)}</g>
    )}
    <path d="M44 74h9v-7h7v7h8v-12h10v13h5v-8h8v4h5v-10h11v11h8v-6h5v5h8v-9h8v11h5v14H44z" fill="#4c4765" />
    <path d="M44 80h12v-7h11v6h8v-9h11v11h5v-8h7v-4h10v12h9v-8h9v6h5v-8h10v16H44z" fill="#2e304b" />
    {[51, 59, 63, 79, 83, 93, 103, 106, 120, 135].map((x, i) =>
      <g key={x}>{px(x, 76 + i * 7 % 8, 2, 2, '#e9aa76', i === 6 && frame % 79 < 7 ? 0.2 : 0.8)}</g>
    )}
    {px(90, 29, 3, 59, '#16172c')}
    {px(92, 29, 1, 59, '#67617d')}
    {px(43, 57, 99, 3, '#25243a')}
    {px(40, 87, 106, 4, '#6a5058')}
    {px(38, 90, 110, 3, '#16172c')}
    {px(36, 24, 115, 2, '#58435b')}
    {px(36, 26, 2, 8, '#58435b')}
    {px(149, 26, 2, 8, '#58435b')}
  </g>;
}

function Shelf() {
  return <g>
    {px(161, 48, 62, 5, '#161928')}
    {px(163, 47, 58, 3, '#7e595b')}
    {px(171, 52, 4, 6, '#41364c')}
    {px(210, 52, 4, 6, '#41364c')}
    <path d="M174 45V30h5v15h2V34h5v11h1V28h4v17h2V33h5v12z" fill="#987077" />
    {px(174, 33, 5, 2, '#d8a679')}
    {px(181, 38, 5, 2, '#d69377')}
    {px(187, 31, 4, 3, '#e6c28d')}
    {px(193, 37, 5, 2, '#adc1a1')}
    {px(201, 35, 2, 11, '#313956')}
    {px(204, 37, 3, 9, '#e4ad83')}
    <path d="M212 37h10l-2 10h-6z" fill="#be775f" />
    <path d="M217 37v-7h-3v-3h-3v2h2v3h2v5zm1 0v-5h4v-4h3v2h-2v4h-3v3z" fill="#81aa91" />
    {px(164, 67, 45, 25, '#191d2d')}
    {px(166, 69, 41, 21, '#665571')}
    {px(169, 72, 35, 15, '#2d364c')}
    <path d="M170 85l8-8 4 4 5-6 10 10h6v2h-34z" fill="#54718a" />
    {px(195, 74, 3, 3, '#e3b384')}
  </g>;
}

export function Room({ frame, door = 0 }: { frame: number; door?: number }) {
  const opening = Math.round(door * 24);
  return <g>
    {px(0, 0, 320, 180, '#293246')}
    {px(0, 0, 320, 9, '#1a2034')}
    {px(0, 9, 320, 3, '#3d3b54')}
    {Array.from({length: 33}, (_, i) =>
      <g key={i}>{px(3 + i * 10, 12, 1, 93, i % 2 ? '#333c51' : '#252e43')}</g>
    )}
    {px(0, 102, 320, 23, '#4b3949')}
    {px(0, 102, 320, 3, '#82626a')}
    {px(0, 105, 320, 2, '#28263a')}
    {Array.from({length: 15}, (_, i) => <g key={i}>
      {px(i * 22 + 2, 110, 19, 12, '#362b3d')}
      {px(i * 22 + 3, 111, 17, 10, '#604652')}
      {px(i * 22 + 4, 112, 15, 8, '#503d4b')}
    </g>)}
    {px(0, 124, 320, 3, '#202338')}
    {px(0, 127, 320, 53, '#483746')}
    <path d="M0 137h320v12H0zm0 29h320v14H0z" fill="#513a48" />
    {[130, 137, 149, 166, 177].map(y => <g key={y}>{px(0, y, 320, 1, '#332b3c')}{px(0, y + 1, 320, 1, '#694752')}</g>)}
    <path d="M14 128L0 139m67-10l-20 20m66-20l-15 20m128-20l14 20m49-20l21 20M46 150L23 177m74-27l-18 27m160-27l18 27m52-27l11 12" fill="none" stroke="#332b3c" />
    <path d="M66 137h154l14 17h-3v7H53v-7z" fill="#2e2539" />
    <path d="M69 137h148l13 17v4H57v-4z" fill="#645162" />
    <path d="M71 139h144l11 15H61z" fill="#39374f" />
    <path d="M76 141h134l8 10H69z" fill="#4b465c" />
    {[83, 111, 139, 167, 195].map(x => <g key={x}>
      <path d={'M'+x+' 145l5-3 5 3-5 3z'} fill="#816373" />
    </g>)}
    <Skyline frame={frame} />
    <Shelf />
    <g>
      {px(242, 45, 55, 84, '#221f34')}
      {px(245, 48, 49, 79, '#8e6867')}
      {px(248, 50, 43, 77, '#342a40')}
      {px(251, 53, 37, 74, '#222541')}
      {px(252, 60, 33, 67, '#5c4c62')}
      {px(252, 101, 33, 26, '#756173')}
      {px(254, 102, 24, 2, '#a38789')}
      <path d="M252 127h35l10 8h-49z" fill="#87656b" />
      {px(251 + opening, 53, 37 - opening, 74, '#705466')}
      {px(251 + opening, 53, 1, 74, '#b18079')}
      {px(254 + opening, 56, 30 - opening, 30, '#8c6570')}
      {px(256 + opening, 58, 26 - opening, 26, '#654a5e')}
      {px(254 + opening, 99, 30 - opening, 24, '#8c6570')}
      {px(256 + opening, 101, 26 - opening, 20, '#654a5e')}
      {px(255 + opening, 91, 4, 4, '#dca279')}
      {px(255 + opening, 91, 2, 1, '#ffd09a')}
      {px(239, 127, 61, 2, '#262438')}
      {px(236, 38, 66, 3, '#32364a')}
      {px(257, 39, 24, 7, '#25273a')}
      {px(260, 40, 18, 2, '#91aa9e')}
    </g>
    <g>
      {px(16, 91, 4, 36, '#2b283c')}
      {px(17, 91, 2, 36, '#9b6f67')}
      {px(10, 126, 16, 2, '#282539')}
      <path d="M12 77h12l6 15H6z" fill="#372b3a" />
      <path d="M13 79h10l5 11H8z" fill="#e8a771" />
      <path d="M15 79h5l3 11h-11z" fill="#ffe0a0" />
      <path d="M7 91h22l24 34H0v-19z" fill="#f8b77f" opacity=".07" />
      <path d="M9 91h18l14 25H0v-10z" fill="#f8b77f" opacity=".07" />
    </g>
  </g>;
}

export function Desk({ frame, open = false, emphasis = 0 }: { frame: number; open?: boolean; emphasis?: number }) {
  return <g>
    <path d="M33 132h105l17 10H26z" fill="#251f31" opacity=".65" />
    <path d="M35 110h9v28h-9zm100 0h9v28h-9z" fill="#302637" />
    {px(38, 115, 3, 21, '#a36b62')}
    {px(137, 115, 3, 21, '#885d59')}
    <path d="M39 99h96l14 9v8H30v-8z" fill="#271f31" />
    <path d="M40 100h95l10 8H33z" fill="#985e5b" />
    <path d="M41 101h92l9 5H36z" fill="#be806c" />
    {px(32, 109, 115, 4, '#a27265')}
    {px(38, 115, 102, 5, '#654555')}
    {px(44, 116, 34, 2, '#876170')}
    {px(92, 116, 39, 2, '#876170')}
    <path d="M50 97h15l2 3H48z" fill="#75505b" />
    <path d="M51 90h11v8H51zm11 1h4v4h-4" stroke="#302438" strokeWidth="2" fill="#774f58" />
    {px(51, 90, 10, 3, '#d79d79')}
    {px(52, 90, 7, 1, '#462938')}
    <path d={'M54 '+(87 - Math.floor(frame / 10) % 4)+'h2v-3h2v-3'} fill="none" stroke="#ffe5c4" opacity=".37" />
    <g transform="translate(88 95)">
      {open ? <>
        <path d="M0 1h12l4 2 5-2h13l4 10H20l-4 1-4-1H-3z" fill="#382738" />
        <path d="M1 0h11l4 2 5-2h12l2 8H21l-5 2-5-2H-1z" fill="#ffe4b4" />
        <path d="M2 2h10l2 1M2 4h10m-11 2h11m7-3h12m-12 2h12m-11 2h7" fill="none" stroke="#a1726f" />
        {px(15, 2, 2, 7, '#d08879')}
      </> : <>
        <path d="M0 2h25l4 7H-2z" fill="#3c283e" />
        <path d="M1 0h23l4 7H-1z" fill="#63a696" />
        {px(2, 1, 3, 5, '#2a635f')}
        {px(9, 2, 12, 2, '#e5c38d')}
      </>}
    </g>
    {emphasis > 0 && <g opacity={emphasis}>
      <path d="M83 96v-6h8m34 0h7v6m0 5v7h-7m-34 0h-8v-7" fill="none" stroke="#ffd893" />
      {px(129, 87, 2, 2, '#ffe7aa')}
      {px(134, 91, 2, 2, '#ffe7aa')}
    </g>}
  </g>;
}

export function Dog({ x, y, frame, side = false, walking = false, writing = false, thinking = false, scale = 1 }:
  {x: number; y: number; frame: number; side?: boolean; walking?: boolean; writing?: boolean; thinking?: boolean; scale?: number}) {
  const stride = Math.floor(frame / 4) % 4;
  const bob = walking ? (stride % 2 ? -2 : 0) : (Math.floor(frame / 13) % 2 ? 0 : -1);
  const blink = frame % 84 > 79;
  const open = !walking && frame % 13 < 5 && !blink;
  const jog = walking ? [-4, 0, 5, 0][stride] : 0;

  return <g transform={`translate(${Math.round(x)} ${Math.round(y) + bob}) scale(${scale})`}>
    <path d="M-17 0h36v3h-36z" fill="#211c31" opacity=".75" />
    <path d={stride % 2 ? 'M-12-13h-7v-7h4v3h8v5z' : 'M-12-12h-7v-5h-4v-4h7v5h8v6z'} fill={ink} />
    <path d={stride % 2 ? 'M-14-15h-4v-4h2v4h6v2z' : 'M-14-14h-4v-4h-3v-2h4v5h7v2z'} fill={toast} />
    <g transform={`translate(${-jog} 0)`}>
      {px(-11, -9, 8, 10, ink)}
      {px(-10, -8, 6, 7, '#2c3851')}
      {px(-11, -2, 7, 2, '#9c796b')}
    </g>
    <g transform={`translate(${jog} ${walking && stride === 1 ? -2 : 0})`}>
      {px(4, -9, 8, 10, ink)}
      {px(5, -8, 6, 7, '#43506a')}
      {px(5, -2, 7, 2, '#c69a79')}
    </g>
    <path d="M-11-23h21v4h4v10h-2v3h-24v-2h-3v-10h4z" fill={ink} />
    <path d="M-10-22H9v5h3v8h-3v1h-20v-2h-2v-7h3z" fill={teal} />
    <path d="M-9-20h4v8h-2v3h-5v-7h3zm12 1h8v7H6v-3H3z" fill="#71b5a7" />
    <path d="M-10-22h5l13 12v3H4l-14-12z" fill="#263d4b" />
    {px(4, -14, 10, 8, '#273346')}
    {px(5, -14, 8, 6, '#d09163')}
    {px(7, -13, 4, 2, '#f2c384')}
    {side ? <>
      <path d="M-13-26v-7h2v-6h2v-5h4v4h3v4h3v-6h6v3h3v6h3v4h7v4h4v5h-4v3H-8v-3h-5z" fill={ink} />
      <path d="M-11-27v-7h2v-7h3v4h3v5h6v-7h4v4h2v4h3v5h8v3h2v3H-8v-3h-3z" fill={toast} />
      <path d="M-8-38h2v4h2v3h-4zm13 1h2v5H4z" fill="#f4ac83" />
      <path d="M-5-27h5v-3h4v6h5v-1h10v3h3v2H-5z" fill={cream} />
      {px(7, -29, 2, blink ? 1 : 4, ink)}
      {px(19, -25, 4, 3, ink)}
      {px(14, -21, 5, 1, '#955458')}
      {px(0, -25, 4, 2, '#ecaa87')}
      <g transform={`translate(${writing ? (stride % 2 ? 5 : 3) : -jog / 2} ${writing ? -4 : 0})`}>
        <path d="M10-18h4v3h3v4h-6v-2h-2z" fill={ink} />
        <path d="M11-16h2v3h3v1h-4z" fill={cream} />
        {writing && <path d="M16-14h2v-2h2v-2h2v2h-2v2h-2v2h-2z" fill="#eec27c" />}
      </g>
    </> : <>
      <path d="M-16-36h2v-6h5v3h3v4H5v-4h3v-3h5v3h2v6h2v6h2v6h-3v3h-5v2h-22v-2h-5v-3h-3v-6h3z" fill={ink} />
      <path d="M-14-34h2v-6h3v4h3v3H6v-3h3v-4h3v5h2v9h3v5h-4v3h-25v-2h-4v-5h2z" fill={toast} />
      <path d="M-12-37h2v3h3v4h-5zm23 0h-2v3H6v4h5z" fill="#f6ad83" />
      <path d="M-2-33h4v5h2v3h3v2h7v4H9v2H-9v-2h-5v-4h7v-2h3v-3h2z" fill={cream} />
      {px(-9, -29 + (blink ? 2 : 0), 2, blink ? 1 : 4, ink)}
      {px(7, -29 + (blink ? 2 : 0), 2, blink ? 1 : 4, ink)}
      {px(-2, -25, 4, 3, ink)}
      {px(-12, -24, 3, 2, '#ecaa87')}
      {px(9, -24, 3, 2, '#ecaa87')}
      {px(-2, -21, 4, open ? 3 : 1, '#683846')}
      {open && px(-1, -19, 2, 1, '#ed8e7f')}
      {px(-14, -12 + (thinking ? -6 : 0), 6, 4, ink)}
      {px(-13, -12 + (thinking ? -6 : 0), 4, 3, cream)}
      {px(10, -12, 5, 4, ink)}
      {px(11, -12, 3, 3, cream)}
    </>}
  </g>;
}
