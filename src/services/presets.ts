import type { DishPalette } from './recipe-art.ts';

export interface PresetRecipe {
  id: string;
  cuisine: 'zh' | 'western';
  mealSlot: 'lunch' | 'dinner';
  nameZh: string;
  nameEn: string;
  descriptionZh: string;
  descriptionEn: string;
  prepTime: string;
  cookTime: string;
  servings: number;
  ingredientsZh: string[];
  ingredientsEn: string[];
  instructionsZh: string[];
  instructionsEn: string[];
  palette: DishPalette;
}

export const PRESET_RECIPES: PresetRecipe[] = [
  {
    id: 'tomato-eggs',
    cuisine: 'zh',
    mealSlot: 'lunch',
    nameZh: '番茄炒蛋',
    nameEn: 'Tomato & Scrambled Eggs',
    descriptionZh: '经典家常番茄炒蛋，酸甜滑嫩，10分钟快手下饭菜。',
    descriptionEn: 'Classic homestyle Chinese stir-fried tomatoes and fluffy scrambled eggs, ready in 10 minutes.',
    prepTime: '5m',
    cookTime: '8m',
    servings: 2,
    ingredientsZh: ['西红柿 2 个', '鸡蛋 3 个', '小葱 1 根', '食用盐 1 茶匙', '白砂糖 半茶匙'],
    ingredientsEn: ['2 ripe tomatoes', '3 eggs', '1 scallion', '1 tsp salt', '0.5 tsp sugar'],
    instructionsZh: [
      '西红柿洗净切块，鸡蛋打入碗中加少许盐搅打均匀，小葱切葱花。',
      '热锅倒油，先下蛋液中火滑炒至金黄凝固盛出备用。',
      '锅中留底油下西红柿翻炒出汁，加入白糖和盐调味，倒回鸡蛋翻匀撒葱花出锅。',
    ],
    instructionsEn: [
      'Wash and wedge the tomatoes, beat the eggs with a pinch of salt, and finely chop the scallion.',
      'Heat oil in a wok, scramble the eggs until fluffy and golden, then transfer to a plate.',
      'Stir-fry the tomatoes until juicy, season with sugar and salt, fold the eggs back in, and top with scallions.',
    ],
    palette: { bg: [255, 246, 232], table: [224, 191, 152], main: [255, 206, 68], accent: [226, 62, 46], garnish: [66, 165, 78] },
  },
  {
    id: 'kung-pao-chicken',
    cuisine: 'zh',
    mealSlot: 'dinner',
    nameZh: '宫保鸡丁',
    nameEn: 'Kung Pao Chicken',
    descriptionZh: '香辣微甜、鸡丁滑嫩、花生酥脆的川味经典下饭菜。',
    descriptionEn: 'Savory, tangy, lightly spicy Sichuan stir-fried chicken with crunchy peanuts and scallions.',
    prepTime: '12m',
    cookTime: '10m',
    servings: 2,
    ingredientsZh: ['鸡腿肉 300 克', '熟花生米 50 克', '黄瓜 1 根', '干辣椒 6 个', '生抽 2 汤匙', '香醋 1 汤匙'],
    ingredientsEn: ['300g boneless chicken thighs', '50g roasted peanuts', '1 cucumber', '6 dried chilies', '2 tbsp soy sauce', '1 tbsp black vinegar'],
    instructionsZh: [
      '鸡腿肉切丁用少许料酒、淀粉抓匀腌制10分钟，黄瓜切丁，调好宫保碗汁。',
      '热锅滑炒鸡丁至变色微焦，下干辣椒和葱姜爆香。',
      '倒入黄瓜丁和碗汁大火收亮，关火前撒入熟花生米翻匀即可。',
    ],
    instructionsEn: [
      'Dice the chicken and marinate with starch for 10 minutes; dice cucumber and whisk the Kung Pao sauce.',
      'Sear chicken in a hot wok until golden, then stir-fry dried chilies and aromatics until fragrant.',
      'Toss in cucumber and sauce to glaze over high heat, then fold in roasted peanuts just before serving.',
    ],
    palette: { bg: [253, 242, 233], table: [215, 178, 140], main: [198, 96, 44], accent: [176, 42, 34], garnish: [76, 162, 74] },
  },
  {
    id: 'garlic-broccoli',
    cuisine: 'zh',
    mealSlot: 'lunch',
    nameZh: '蒜蓉西兰花',
    nameEn: 'Garlic Stir-Fried Broccoli',
    descriptionZh: '清脆翠绿、蒜香浓郁的低脂快手家常素菜。',
    descriptionEn: 'Crisp-tender bright green broccoli florets wok-tossed with fragrant garlic and oyster sauce.',
    prepTime: '5m',
    cookTime: '6m',
    servings: 2,
    ingredientsZh: ['西兰花 1 颗', '大蒜 4 瓣', '蚝油 1 汤匙', '食用盐 半茶匙'],
    ingredientsEn: ['1 head broccoli', '4 cloves garlic', '1 tbsp oyster sauce', '0.5 tsp salt'],
    instructionsZh: [
      '西兰花掰成小朵洗净，大蒜剁成蒜末备用。',
      '沸水加少许盐和油，将西兰花焯烫90秒后捞出沥干。',
      '热锅爆香蒜末，倒入西兰花和蚝油快速翻炒均匀装盘。',
    ],
    instructionsEn: [
      'Cut broccoli into bite-sized florets and finely mince the garlic.',
      'Blanch broccoli in salted boiling water for 90 seconds, then drain thoroughly.',
      'Saute garlic until fragrant, toss in broccoli and oyster sauce over high heat, and serve immediately.',
    ],
    palette: { bg: [242, 250, 244], table: [210, 226, 214], main: [46, 138, 68], accent: [248, 228, 162], garnish: [86, 178, 102] },
  },
  {
    id: 'black-pepper-beef-pasta',
    cuisine: 'western',
    mealSlot: 'dinner',
    nameZh: '黑椒牛柳意面',
    nameEn: 'Black Pepper Beef Pasta',
    descriptionZh: '浓郁黑椒酱汁包裹弹牙意面与嫩滑牛柳，20分钟高蛋白晚餐。',
    descriptionEn: 'Al dente spaghetti tossed with seared tender beef strips, bell peppers, and aromatic black pepper sauce.',
    prepTime: '10m',
    cookTime: '12m',
    servings: 2,
    ingredientsZh: ['意大利面 180 克', '牛里脊 200 克', '洋葱 半个', '青红彩椒 1 个', '黑胡椒碎 1 汤匙', '黄油 15 克'],
    ingredientsEn: ['180g spaghetti', '200g beef tenderloin', '0.5 onion', '1 bell pepper', '1 tbsp cracked black pepper', '15g butter'],
    instructionsZh: [
      '沸水加盐将意大利面煮至弹牙捞出拌少许橄榄油；牛柳切条腌制。',
      '热锅下黄油大火快煎牛柳至七成熟盛出，同锅炒香洋葱丝与彩椒丝。',
      '放入意面、牛柳、黑胡椒碎及少许煮面水大火翻炒收汁。',
    ],
    instructionsEn: [
      'Boil spaghetti in salted water until al dente; slice and season beef strips.',
      'Sear beef in melted butter over high heat and set aside; saute sliced onion and bell peppers.',
      'Return beef and pasta with black pepper and a splash of pasta water, tossing until glossy.',
    ],
    palette: { bg: [248, 244, 238], table: [212, 196, 176], main: [236, 192, 102], accent: [118, 68, 48], garnish: [68, 148, 72] },
  },
  {
    id: 'teriyaki-chicken-bowl',
    cuisine: 'zh',
    mealSlot: 'lunch',
    nameZh: '照烧鸡腿饭',
    nameEn: 'Teriyaki Chicken Rice Bowl',
    descriptionZh: '焦香多汁照烧去骨鸡腿排搭配米饭与时蔬，一人食或家庭简餐首选。',
    descriptionEn: 'Caramelized glazed boneless chicken thighs served over steamed rice with crisp greens.',
    prepTime: '10m',
    cookTime: '15m',
    servings: 2,
    ingredientsZh: ['去骨鸡腿 2 只', '大米 200 克', '生抽 2 汤匙', '蜂蜜 1 汤匙', '料酒 1 汤匙', '白芝麻 少许'],
    ingredientsEn: ['2 boneless chicken thighs', '200g jasmine rice', '2 tbsp soy sauce', '1 tbsp honey', '1 tbsp cooking wine', '1 tsp sesame seeds'],
    instructionsZh: [
      '鸡腿去骨用刀背轻拍，加少许盐和黑胡椒腌制；调匀照烧酱汁。',
      '平底锅鸡皮朝下中小火煎出鸡油至表皮金黄酥脆，翻面煎熟。',
      '淋入照烧酱汁小火收至浓稠亮泽，切块铺在热米饭上撒白芝麻。',
    ],
    instructionsEn: [
      'Score boneless chicken thighs lightly and whisk soy sauce, honey, and cooking wine.',
      'Pan-sear chicken skin-side down until crisp and golden, then flip to cook through.',
      'Pour in the glaze and simmer until thick and glossy; slice over steamed rice and sprinkle sesame seeds.',
    ],
    palette: { bg: [255, 248, 238], table: [228, 198, 162], main: [188, 108, 44], accent: [246, 242, 232], garnish: [72, 156, 78] },
  },
  {
    id: 'creamy-mushroom-soup',
    cuisine: 'western',
    mealSlot: 'dinner',
    nameZh: '奶油蘑菇汤',
    nameEn: 'Creamy Mushroom Soup',
    descriptionZh: '口蘑黄油慢炒融合淡奶油，丝滑醇香的暖胃西式浓汤。',
    descriptionEn: 'Velvety, deeply savory mushroom soup simmered with butter, garlic, onion, and light cream.',
    prepTime: '8m',
    cookTime: '18m',
    servings: 2,
    ingredientsZh: ['口蘑 250 克', '洋葱 半个', '淡奶油 100 毫升', '牛奶 150 毫升', '黄油 20 克', '黑胡椒粉 少许'],
    ingredientsEn: ['250g white mushrooms', '0.5 onion', '100ml heavy cream', '150ml milk', '20g butter', '0.5 tsp black pepper'],
    instructionsZh: [
      '口蘑切片，洋葱切碎；热锅融化黄油将洋葱与口蘑炒至金黄出香。',
      '加入牛奶小火煮10分钟，用料理机打成顺滑浓汤（可留几片蘑菇装饰）。',
      '倒回锅中加入淡奶油、盐与黑胡椒粉微沸搅拌均匀即可享用。',
    ],
    instructionsEn: [
      'Slice mushrooms and dice onion; saute both in butter until deeply golden and fragrant.',
      'Pour in milk and simmer for 10 minutes, then blend until silky smooth.',
      'Stir in cream, salt, and black pepper over low heat until warmed through and garnish.',
    ],
    palette: { bg: [249, 247, 242], table: [220, 212, 200], main: [238, 228, 204], accent: [148, 122, 98], garnish: [78, 154, 84] },
  },
];
