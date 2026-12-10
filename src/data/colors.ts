export interface AmongColor {
  id: string;
  name: string;
  hex: string;
  shadowHex: string;
}

export const AMONG_COLORS: AmongColor[] = [
  { id: 'vermelho', name: 'Vermelho', hex: '#C51111', shadowHex: '#7A0838' },
  { id: 'azul', name: 'Azul', hex: '#132ED1', shadowHex: '#09158E' },
  { id: 'verde', name: 'Verde', hex: '#117F2D', shadowHex: '#0A4D2E' },
  { id: 'rosa', name: 'Rosa', hex: '#ED54BA', shadowHex: '#AB2BAD' },
  { id: 'laranja', name: 'Laranja', hex: '#EF7D0D', shadowHex: '#B33E15' },
  { id: 'amarelo', name: 'Amarelo', hex: '#F5F557', shadowHex: '#C38823' },
  { id: 'preto', name: 'Preto', hex: '#3F474E', shadowHex: '#1E1F26' },
  { id: 'branco', name: 'Branco', hex: '#D6E0F0', shadowHex: '#8394BF' },
  { id: 'roxo', name: 'Roxo', hex: '#6B2FBB', shadowHex: '#3B177C' },
  { id: 'marrom', name: 'Marrom', hex: '#71491E', shadowHex: '#5E2615' },
  { id: 'ciano', name: 'Ciano', hex: '#38FEDC', shadowHex: '#24A8BE' },
  { id: 'lima', name: 'Lima', hex: '#50EF39', shadowHex: '#15A742' },
  { id: 'carmin', name: 'Carmin', hex: '#750F2B', shadowHex: '#46071A' },
  { id: 'rosado', name: 'Rosado', hex: '#ECC0D3', shadowHex: '#B87898' },
  { id: 'cinza', name: 'Cinza', hex: '#708496', shadowHex: '#485665' },
  { id: 'banana', name: 'Banana', hex: '#FFFEBE', shadowHex: '#C2BD72' },
  { id: 'caqui', name: 'Caqui', hex: '#928776', shadowHex: '#595146' },
  { id: 'coral', name: 'Coral', hex: '#EC7578', shadowHex: '#B54851' },
];

export const COLOR_BY_ID: Record<string, AmongColor> = Object.fromEntries(
  AMONG_COLORS.map((c) => [c.id, c])
);
