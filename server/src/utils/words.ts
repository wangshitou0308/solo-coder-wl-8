import { Word, Difficulty } from '../types';

export const wordList: Word[] = [
  { text: '太阳', difficulty: 'easy' },
  { text: '月亮', difficulty: 'easy' },
  { text: '星星', difficulty: 'easy' },
  { text: '苹果', difficulty: 'easy' },
  { text: '香蕉', difficulty: 'easy' },
  { text: '西瓜', difficulty: 'easy' },
  { text: '房子', difficulty: 'easy' },
  { text: '汽车', difficulty: 'easy' },
  { text: '飞机', difficulty: 'easy' },
  { text: '小狗', difficulty: 'easy' },
  { text: '猫咪', difficulty: 'easy' },
  { text: '鱼', difficulty: 'easy' },
  { text: '鸟', difficulty: 'easy' },
  { text: '花', difficulty: 'easy' },
  { text: '树', difficulty: 'easy' },
  { text: '山', difficulty: 'easy' },
  { text: '水', difficulty: 'easy' },
  { text: '火', difficulty: 'easy' },
  { text: '眼睛', difficulty: 'easy' },
  { text: '手', difficulty: 'easy' },
  { text: '雨伞', difficulty: 'easy' },
  { text: '书', difficulty: 'easy' },
  { text: '笔', difficulty: 'easy' },
  { text: '杯子', difficulty: 'easy' },
  { text: '椅子', difficulty: 'easy' },
  { text: '桌子', difficulty: 'easy' },
  { text: '电视', difficulty: 'easy' },
  { text: '手机', difficulty: 'easy' },
  { text: '电脑', difficulty: 'easy' },
  { text: '眼镜', difficulty: 'easy' },
  { text: '恐龙', difficulty: 'medium' },
  { text: '熊猫', difficulty: 'medium' },
  { text: '长颈鹿', difficulty: 'medium' },
  { text: '大象', difficulty: 'medium' },
  { text: '狮子', difficulty: 'medium' },
  { text: '老虎', difficulty: 'medium' },
  { text: '金字塔', difficulty: 'medium' },
  { text: '长城', difficulty: 'medium' },
  { text: '摩天轮', difficulty: 'medium' },
  { text: '过山车', difficulty: 'medium' },
  { text: '钢琴', difficulty: 'medium' },
  { text: '吉他', difficulty: 'medium' },
  { text: '篮球', difficulty: 'medium' },
  { text: '足球', difficulty: 'medium' },
  { text: '游泳', difficulty: 'medium' },
  { text: '跳舞', difficulty: 'medium' },
  { text: '厨师', difficulty: 'medium' },
  { text: '医生', difficulty: 'medium' },
  { text: '警察', difficulty: 'medium' },
  { text: '消防员', difficulty: 'medium' },
  { text: '冰淇淋', difficulty: 'medium' },
  { text: '汉堡', difficulty: 'medium' },
  { text: '披萨', difficulty: 'medium' },
  { text: '寿司', difficulty: 'medium' },
  { text: '咖啡', difficulty: 'medium' },
  { text: '奶茶', difficulty: 'medium' },
  { text: '仙人掌', difficulty: 'medium' },
  { text: '向日葵', difficulty: 'medium' },
  { text: '彩虹', difficulty: 'medium' },
  { text: '雪人', difficulty: 'medium' },
  { text: '圣诞树', difficulty: 'medium' },
  { text: '吸血鬼', difficulty: 'hard' },
  { text: '狼人', difficulty: 'hard' },
  { text: '独角兽', difficulty: 'hard' },
  { text: '时光机', difficulty: 'hard' },
  { text: '外星人', difficulty: 'hard' },
  { text: '宇航员', difficulty: 'hard' },
  { text: '潜水艇', difficulty: 'hard' },
  { text: '直升机', difficulty: 'hard' },
  { text: '机器人', difficulty: 'hard' },
  { text: '变形金刚', difficulty: 'hard' },
  { text: '哈利波特', difficulty: 'hard' },
  { text: '蜘蛛侠', difficulty: 'hard' },
  { text: '蝙蝠侠', difficulty: 'hard' },
  { text: '钢铁侠', difficulty: 'hard' },
  { text: '美国队长', difficulty: 'hard' },
  { text: '蒙娜丽莎', difficulty: 'hard' },
  { text: '贝多芬', difficulty: 'hard' },
  { text: '爱因斯坦', difficulty: 'hard' },
  { text: '拿破仑', difficulty: 'hard' },
  { text: '莎士比亚', difficulty: 'hard' },
  { text: '马拉松', difficulty: 'hard' },
  { text: '奥林匹克', difficulty: 'hard' },
  { text: '百老汇', difficulty: 'hard' },
  { text: '好莱坞', difficulty: 'hard' },
  { text: '硅谷', difficulty: 'hard' },
];

export function getRandomWord(difficulty?: Difficulty): Word {
  let filteredWords = wordList;
  if (difficulty) {
    filteredWords = wordList.filter(w => w.difficulty === difficulty);
  }
  const randomIndex = Math.floor(Math.random() * filteredWords.length);
  return filteredWords[randomIndex];
}

export function getRandomWords(count: number, difficulty?: Difficulty): Word[] {
  const shuffled = [...wordList].sort(() => Math.random() - 0.5);
  const filtered = difficulty ? shuffled.filter(w => w.difficulty === difficulty) : shuffled;
  return filtered.slice(0, Math.min(count, filtered.length));
}

export default {
  wordList,
  getRandomWord,
  getRandomWords,
};
