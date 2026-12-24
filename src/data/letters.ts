export interface NpcDef {
  key: 'baker' | 'fisherman' | 'keeper';
  name: string;
  x: number;
  z: number;
  line: string;
}

/** P0 的 3 位岛民（P1 扩到 7 位）。坐标与世界布置约定一致 */
export const NPCS: NpcDef[] = [
  {
    key: 'baker',
    name: '面包师',
    x: -6.5,
    z: 8.0,
    line: '「刚出炉的面包还热着——正好，配这封迟到了很多年的信。」',
  },
  {
    key: 'fisherman',
    name: '渔夫',
    x: 4.2,
    z: 18.6,
    line: '「海上的雾，好像散了一点……原来信真的会到啊。」',
  },
  {
    key: 'keeper',
    name: '老灯塔员',
    x: 0.6,
    z: -13.8,
    line: '「这盏灯，等这封信，等了太多年了。谢谢你，猫邮差。」',
  },
];
