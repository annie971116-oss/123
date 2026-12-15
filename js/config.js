/**
 * 貓狗大戰：知識王蛇梯棋 - 遊戲整體常數與配置
 * 100 格經典蛇梯棋、知識王 750 題庫、無技能純粹益智競技、最先到達第 100 格獲勝
 */
export const GAME_CONFIG = {
  // 答題限時：20 秒
  QUIZ_TIME_LIMIT: 20,

  // 蛇梯棋盤網格設定 (10 欄 x 10 列 = 100 格)
  GRID_COLUMNS: 10,
  GRID_ROWS: 10,
  TOTAL_TILES: 100,

  // 梯子與蛇的固定數量 (每局隨機合理放置，不會出現如 10 到 96 的誇張跨度)
  LADDER_COUNT: 7,
  SNAKE_COUNT: 7,

  // 梯子/蛇合理跨度限制
  MIN_ROW_SPAN: 1,
  MAX_ROW_SPAN: 3,
  MIN_TILE_SPAN: 10,
  MAX_TILE_SPAN: 30,

  // 預設備用梯子配置 (僅作為隨機生成器極端回退之用)
  LADDERS: {
    4: 25,
    9: 31,
    21: 42,
    28: 48,
    51: 67,
    71: 92,
    80: 99,
  },

  // 預設備用蛇配置
  SNAKES: {
    17: 7,
    47: 26,
    62: 41,
    64: 44,
    87: 66,
    95: 75,
    98: 79,
  },

  // 關卡主題清單
  THEMES: {
    life: {
      id: 'life',
      name: '生活常識館',
      icon: '🌿',
      subtitle: '居家生活・健康衛生・日常智慧',
      desc: '洗手五步驟、生活智慧、健康養生與居家安全常識！',
      badge: '生活常識',
    },
    nature: {
      id: 'nature',
      name: '自然科學殿堂',
      icon: '🔬',
      subtitle: '可愛動物・宇宙星空・自然奧秘',
      desc: '貓狗趣味習性、神奇大自然、天文行星與生活科學！',
      badge: '自然科學',
    },
    world: {
      id: 'world',
      name: '環遊世界地理',
      icon: '🗺️',
      subtitle: '各國名勝・世界地標・地理風情',
      desc: '世界名勝古蹟、名城地標、各國首都與地理大冒險！',
      badge: '世界地理',
    },
    anime: {
      id: 'anime',
      name: '動漫娛樂小鎮',
      icon: '🎬',
      subtitle: '童話故事・經典動漫・影視角色',
      desc: '經典卡通明星、人氣動漫名作、童話傳說與影視娛樂！',
      badge: '動漫娛樂',
    },
    food: {
      id: 'food',
      name: '吃貨美食天地',
      icon: '🍔',
      subtitle: '美味小吃・甜點飲料・料理文化',
      desc: '夜市必吃小吃、甜點飲品由來、各地佳餚與吃貨指南！',
      badge: '美食文化',
    },
    all: {
      id: 'all',
      name: '全能知識王擂台',
      icon: '👑',
      subtitle: '五大領域跨界綜合大考驗',
      desc: '全方位匯集 750 題知識王題庫，隨機快問快答爬梯衝刺！',
      badge: '全能綜合',
    },
  },

  // 陣營設定
  FACTIONS: {
    cat: {
      id: 'cat',
      name: '貓咪軍團',
      avatar: '🐱',
      title: '喵喵戰隊',
      primaryColor: '#FF6B8B',
      accentColor: '#FFA3B8',
      lightBg: '#FFF0F4',
      badge: '🎀',
    },
    dog: {
      id: 'dog',
      name: '狗狗軍團',
      avatar: '🐶',
      title: '汪汪戰隊',
      primaryColor: '#3A96FF',
      accentColor: '#78B8FF',
      lightBg: '#F0F6FF',
      badge: '🦴',
    },
  },

  // 電腦強度三段配置
  AI_DIFFICULTIES: {
    easy: {
      id: 'easy',
      name: '🟢 呆萌幼幼 (簡單)',
      desc: '答題節奏輕鬆，較容易答錯退回原格，適合新手與休閒同樂',
      thinkTimeMin: 900,
      thinkTimeMax: 1500,
      answerDelayMin: 1200,
      answerDelayMax: 1800,
      accuracyByDiff: {
        1: 0.65,
        2: 0.50,
        3: 0.40,
        4: 0.30,
        5: 0.22,
      },
    },
    normal: {
      id: 'normal',
      name: '🟡 活潑寵物 (普通)',
      desc: '反應適中，具備標準常識水準，與玩家你來我往公平競速',
      thinkTimeMin: 800,
      thinkTimeMax: 1200,
      answerDelayMin: 1000,
      answerDelayMax: 1600,
      accuracyByDiff: {
        1: 0.85,
        2: 0.75,
        3: 0.65,
        4: 0.55,
        5: 0.45,
      },
    },
    hard: {
      id: 'hard',
      name: '🔴 戰神霸王 (困難)',
      desc: '知識王級學霸電腦！超高答對率穩健推進，一不留神就會被超車！',
      thinkTimeMin: 600,
      thinkTimeMax: 1000,
      answerDelayMin: 900,
      answerDelayMax: 1400,
      accuracyByDiff: {
        1: 0.96,
        2: 0.90,
        3: 0.84,
        4: 0.78,
        5: 0.70,
      },
    },
  },
};
