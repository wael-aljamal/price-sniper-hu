(() => {
  'use strict';

  const STORAGE_KEYS = {
    basket: 'pshu_basket_v1',
    logs: 'pshu_logs_v1',
    alerts: 'pshu_alerts_v1'
  };

  const ALL_STORES = [
    { name: 'Lidl', color: '#0050aa', url: (q) => `https://www.lidl.hu/q/search?q=${enc(q)}` },
    { name: 'Aldi', color: '#00457c', url: () => 'https://www.aldi.hu/', note: 'ALDI Hungary homepage — browse or search on site (no deep-link query)' },
    { name: 'Tesco', color: '#ee1c2e', url: (q) => `https://bevasarlas.tesco.hu/shop/hu-HU/search?query=${enc(q)}` },
    { name: 'Spar', color: '#007a33', url: (q) => `https://wolt.com/hu/hun/budapest/search?q=${enc(q)}`, note: 'SPAR online shop moved to Wolt (2025) — search Wolt Budapest for SPAR/INTERSPAR' },
    { name: 'Auchan', color: '#e2001a', url: (q) => `https://auchan.hu/shop/search?q=${enc(q)}` },
    { name: 'dm', color: '#1b365d', url: (q) => `https://www.dm.hu/search?query=${enc(q)}&searchType=product` },
    { name: 'Rossmann', color: '#c4002b', url: (q) => `https://shop.rossmann.hu/talalatok?q=${enc(q)}` },
    { name: 'eMAG', color: '#0082e6', url: (q) => `https://www.emag.hu/search/${enc(q)}` },
    { name: 'Alza', color: '#00a651', url: (q) => `https://www.alza.hu/search.htm?exps=${enc(q)}` },
    { name: 'Árukereső', color: '#ff6600', url: (q) => `https://www.arukereso.hu/CategorySearch.php?st=${enc(q)}` },
    { name: 'Temu', color: '#fb7701', url: (q) => `https://www.temu.com/hu/search_result.html?search_key=${enc(q)}` },
  ];

  const EXTRA_STORES = {
    Penny: { name: 'Penny', color: '#cd1719', url: (q) => `https://www.penny.hu/penny-homepage?q=${enc(q)}`, note: 'Penny HU site search (query passed to Penny homepage)' },
    'Müller': { name: 'Müller', color: '#f36f21', url: () => 'https://www.mueller.co.hu/aruvalasztek/', note: 'Müller HU online catalog (no keyword search — browse by category)' },
    'GVH Árfigyelő': { name: 'GVH Árfigyelő', color: '#0b132b', url: (q) => `https://arfigyelo.gvh.hu/kereses/${enc(q)}` }
  };

  // Editable store rule estimates with direct official shipping/terms verification links
  const LANDED_PRESETS = {
    temu: {
      label: 'Temu HU (Editable Estimate)',
      storeName: 'Temu HU',
      taxPct: 0,
      taxNote: 'Default 0% — editable if net/cross-border checkout tax or customs applies',
      shipping: 0,
      minOrder: 5500,
      daysMin: 7,
      daysMax: 14,
      termsUrl: 'https://www.temu.com/hu/shipping-info.html',
      termsLabel: 'Temu HU Shipping & Min-Order Info'
    },
    emag: {
      label: 'eMAG.hu (Editable Estimate)',
      storeName: 'eMAG.hu',
      taxPct: 0,
      taxNote: 'Default 0% — HU retail prices include applicable 5% / 18% / 27% VAT/ÁFA; est. shipping 1,390 Ft standard (790 Ft GLS/FOXPOST locker)',
      shipping: 1390,
      minOrder: 0,
      daysMin: 1,
      daysMax: 3,
      termsUrl: 'https://www.emag.hu/help/szallitasi-informaciok/',
      termsLabel: 'eMAG.hu Delivery Fees & Terms'
    },
    alza: {
      label: 'Alza.hu (Editable Estimate)',
      storeName: 'Alza.hu',
      taxPct: 0,
      taxNote: 'Default 0% — HU retail VAT/ÁFA included; AlzaBox/AlzaPlus can be 0 Ft',
      shipping: 790,
      minOrder: 0,
      daysMin: 1,
      daysMax: 2,
      termsUrl: 'https://www.alza.hu/szallitasi-informacio',
      termsLabel: 'Alza.hu Shipping & Pickup Fees'
    },
    amazon: {
      label: 'Amazon.de → HU (Editable Estimate)',
      storeName: 'Amazon.de',
      taxPct: 0,
      taxNote: 'Default 0% — editable if cross-border checkout adjusts VAT (e.g., DE 19% → HU category VAT 5%/18%/27%) or customs',
      shipping: 2400,
      minOrder: 19500,
      freeShipThreshold: true,
      daysMin: 3,
      daysMax: 6,
      termsUrl: 'https://www.amazon.de/-/en/gp/help/customer/display.html?nodeId=GA6MMBQJBJ5QYUDW',
      termsLabel: 'Amazon.de Delivery Rates to Hungary'
    },
    hu_grocery: {
      label: 'HU Grocery Online (Editable Estimate)',
      storeName: 'Tesco / Auchan Online',
      taxPct: 0,
      taxNote: 'Default 0% — HU grocery VAT/ÁFA (5% / 18% / 27% by category) already included',
      shipping: 1290,
      minOrder: 8000,
      daysMin: 1,
      daysMax: 2,
      termsUrl: 'https://bevasarlas.tesco.hu/shop/hu-HU/zone/hogyan-rendelj-online',
      termsLabel: 'Tesco HU Online Delivery Terms'
    }
  };

  const state = {
    seedMeta: null,
    products: [],
    shopsMeta: null,
    shops: [],
    selectedCategory: 'All',
    currentProduct: null,
    currentQuery: '',
    basket: loadJSON(STORAGE_KEYS.basket, []),
    logs: loadJSON(STORAGE_KEYS.logs, []),
    alerts: loadJSON(STORAGE_KEYS.alerts, []),
    map: null,
    mapMarkers: [],
    selectedMapChain: 'All',
    userPos: { lat: 47.4979, lon: 19.0402, isGps: false },
    qrScanner: null,
    barcodeSeq: 0,
    offSearchSeq: 0,
    currentPlan: null,
    currentMatches: [],
    currentNumericRelaxed: false
  };

  function enc(s) { return encodeURIComponent((s || '').trim()); }
  async function fetchWithTimeout(url, ms = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try { return await fetch(url, { signal: ctrl.signal }); }
    finally { clearTimeout(timer); }
  }
  function normText(s) {
    return (s || '').toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ئ/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ة/g, 'ه')
      .replace(/(\d)[.,](\d)/g, '$1\u066B$2')
      .replace(/[^a-z0-9\u0600-\u06FF\u066B\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  // Offline trilingual grocery / household / drugstore / general-category dictionary.
  // No backend, no accounts, no paid APIs. Canonical labels sit beside Hungarian product names;
  // aliases feed Arabic -> English + Hungarian, English -> Hungarian and accent-insensitive Hungarian search.
  const TRILINGUAL_DICTIONARY = [
    { id: 'milk', en: 'Milk', ar: 'حليب', hu: 'tej', aliases: ['milk', 'milks', 'لبن', 'halib', 'laban', 'tejet', 'tejben', 'tejjel', 'tejnek', 'tejhez', 'tejre', 'tejen'], domain: 'food', excludeCats: ['Baba'] },
    { id: 'bread', en: 'Bread', ar: 'خبز', hu: 'kenyér', aliases: ['bread', 'breads', 'عيش', 'خبز طازج', 'khubz', 'aish', 'kenyer', 'cipó', 'cipo', 'vekni', 'zsemle', 'bun', 'roll', 'kenyeret', 'kenyerben', 'kenyerrel'], domain: 'food' },
    { id: 'eggs', en: 'Eggs', ar: 'بيض', hu: 'tojás', aliases: ['egg', 'eggs', 'بيضة', 'بيضات', 'bayd', 'bayda', 'tojas', 'tojast', 'tojasos', 'tojassal'], domain: 'food' },
    { id: 'chicken', en: 'Chicken', ar: 'دجاج', hu: 'csirke', aliases: ['chicken', 'chickens', 'poultry', 'فراخ', 'دجاجة', 'دجاج طازج', 'dajaj', 'farakh', 'csirke', 'csirkehús', 'csirkehus', 'csirkemell', 'csirkemellfile', 'csirkecomb', 'csirkeszarny', 'grillcsirke', 'csirkét', 'csirkevel', 'csirkehussal', 'tyúk', 'tyuk'], domain: 'food' },
    { id: 'cheese', en: 'Cheese', ar: 'جبن', hu: 'sajt', aliases: ['cheese', 'cheeses', 'جبنة', 'أجبان', 'jubn', 'jubna', 'sajt', 'sajtot', 'sajtos', 'sajttal', 'sajtban', 'trappista', 'cheddar', 'gouda', 'edami', 'ementali', 'mozzarella', 'feta', 'brie', 'camembert', 'camambert', 'omlesztett sajt'], domain: 'food' },
    { id: 'rice', en: 'Rice', ar: 'أرز', hu: 'rizs', aliases: ['rice', 'أرز', 'رز', 'ruz', 'aruz', 'rizs', 'rizst', 'rizsben', 'rizsbol', 'rizsital', 'rizsteszta', 'rizs ital'], domain: 'food' },
    { id: 'sugar', en: 'Sugar', ar: 'سكر', hu: 'cukor', aliases: ['sugar', 'sukkar', 'sukar', 'cukor', 'cukrot', 'cukros', 'cukorral', 'kristalycukor', 'porcukor'], domain: 'food' },
    { id: 'oil', en: 'Oil', ar: 'زيت', hu: 'olaj', aliases: ['oil', 'oils', 'zayt', 'زيت', 'زيت طهي', 'olaj', 'olajat', 'olajos', 'olajjal', 'olajban', 'etolaj', 'napraforgo olaj', 'napraforgo etolaj'], domain: 'food', excludeCats: ['Baba'] },
    { id: 'olive_oil', en: 'Olive oil', ar: 'زيت زيتون', hu: 'olívaolaj', aliases: ['olive oil', 'extra virgin olive oil', 'زيت زيتون', 'زيتون', 'zayt zaytun', 'olivaolaj', 'extra szűz olívaolaj', 'extra szuz olivaolaj'], domain: 'food' },
    { id: 'whole_milk', en: 'Whole milk', ar: 'حليب كامل', hu: 'teljes tej', aliases: ['whole milk', 'full fat milk', 'حليب كامل', 'لبن كامل', 'حليب كامل الدسم', 'halib kamil', 'teljes tej'], domain: 'food', excludeCats: ['Baba'], label: false },
    { id: 'water', en: 'Water', ar: 'ماء', hu: 'víz', aliases: ['water', 'ماء', 'مياه', 'ma', 'mae', 'viz', 'vizet', 'vizben', 'asvanyviz', 'szensavas viz'], domain: 'food' },
    { id: 'mineral_water', en: 'Mineral water', ar: 'مياه معدنية', hu: 'ásványvíz', aliases: ['mineral water', 'مياه معدنية', 'asvanyviz', 'asvanyvizek'], domain: 'food', label: false },
    { id: 'sparkling_water', en: 'Sparkling water', ar: 'مياه غازية', hu: 'szénsavas víz', aliases: ['sparkling water', 'مياه غازية', 'szensavas viz', 'szensavazott viz'], domain: 'food', label: false },
    { id: 'coffee', en: 'Coffee', ar: 'قهوة', hu: 'kávé', aliases: ['coffee', 'qahwa', 'kahwa', 'قهوة', 'قهوه', 'kave', 'kávé', 'szemes kave', 'orolt kave', 'kavet'], domain: 'food' },
    { id: 'tea', en: 'Tea', ar: 'شاي', hu: 'tea', aliases: ['tea', 'teas', 'shay', 'شاي', 'tea filter', 'zold tea', 'fekete tea', 'teat'], domain: 'food' },
    { id: 'butter', en: 'Butter', ar: 'زبدة', hu: 'vaj', aliases: ['butter', 'zubda', 'زبدة', 'زبده', 'vaj', 'vajat', 'teavaj', 'vajjal'], domain: 'food' },
    { id: 'butter_spread', en: 'Butter spread', ar: 'زبدة نباتية', hu: 'vajkrém', aliases: ['butter spread', 'vajkrem', 'vajkrém', 'natúr vajkrém', 'zubda nabatiya'], domain: 'food', label: false },
    { id: 'yogurt', en: 'Yogurt', ar: 'زبادي', hu: 'joghurt', aliases: ['yogurt', 'yoghurt', 'zabadi', 'لبن زبادي', 'روب', 'زبادي', 'joghurt', 'joghurtot', 'gyumolcsjoghurt', 'gyümölcsjoghurt', 'natúr joghurt'], domain: 'food' },
    { id: 'flour', en: 'Flour', ar: 'طحين', hu: 'liszt', aliases: ['flour', 'دقيق', 'طحين', 'taheen', 'tahin', 'liszt', 'lisztet', 'finomliszt', 'retesliszt', 'lisztkeverek'], domain: 'food' },
    { id: 'salt', en: 'Salt', ar: 'ملح', hu: 'só', aliases: ['salt', 'ملح', 'milh', 'so', 'sot', 'sos', 'tengeri so'], domain: 'food' },
    { id: 'tomato', en: 'Tomato', ar: 'طماطم', hu: 'paradicsom', aliases: ['tomato', 'tomatoes', 'طماطم', 'بندورة', 'tamatim', 'banadura', 'paradicsom', 'paradicsomot', 'paradicsomos'], domain: 'food' },
    { id: 'potato', en: 'Potato', ar: 'بطاطا', hu: 'burgonya', aliases: ['potato', 'potatoes', 'بطاطا', 'بطاطس', 'batata', 'batatis', 'burgonya', 'burgonyat', 'burgonyas', 'hasabburgonya', 'krumpli'], domain: 'food' },
    { id: 'onion', en: 'Onion', ar: 'بصل', hu: 'hagyma', aliases: ['onion', 'onions', 'بصل', 'basal', 'hagyma', 'hagymat', 'hagymaval', 'voroshagyma'], domain: 'food' },
    { id: 'garlic', en: 'Garlic', ar: 'ثوم', hu: 'fokhagyma', aliases: ['garlic', 'ثوم', 'thawm', 'fokhagyma', 'fokhagymat', 'fokhagymaval', 'fokhagymas'], domain: 'food' },
    { id: 'pepper', en: 'Pepper', ar: 'فلفل', hu: 'paprika', aliases: ['pepper', 'bell pepper', 'فلفل', 'filfil', 'paprika', 'paprikat', 'paprikas', 'csipospaprikas'], domain: 'food' },
    { id: 'meat', en: 'Meat', ar: 'لحم', hu: 'hús', aliases: ['meat', 'لحم', 'لحوم', 'lahm', 'laham', 'hus', 'hust', 'hussal', 'huspult', 'csirkehus', 'marhahus', 'serteshús'], domain: 'food' },
    { id: 'beef', en: 'Beef', ar: 'لحم بقر', hu: 'marhahús', aliases: ['beef', 'لحم بقر', 'لحم البقر', 'lahm baqar', 'marhahus', 'marhahúst', 'marha', 'marhat', 'marhalabszar', 'marhalábszár', 'daralt marhahus'], domain: 'food' },
    { id: 'pork', en: 'Pork', ar: 'لحم خنزير', hu: 'sertéshús', aliases: ['pork', 'لحم خنزير', 'لحم الخنزير', 'lahm khanzir', 'serteshús', 'serteshust', 'sertes', 'sertest', 'sertéskaraj', 'serteskaraj', 'sertéscomb', 'sertescomb', 'sertésoldalas', 'sertesoldalas', 'sertéstarja', 'sertestarja', 'sertészsír', 'serteszsir'], domain: 'food' },
    { id: 'fish', en: 'Fish', ar: 'سمك', hu: 'hal', aliases: ['fish', 'سمك', 'أسماك', 'samak', 'asmal', 'hal', 'halat', 'halfile', 'halfilé', 'harcsafile', 'harcsafilé', 'tokehal', 'tőkehal', 'tokehalfile', 'ponty', 'pontyszelet', 'lazac', 'lazacfilé'], domain: 'food' },
    { id: 'sausage', en: 'Sausage', ar: 'نقانق', hu: 'kolbász', aliases: ['sausage', 'sausages', 'نقانق', 'سجق', 'naqaniq', 'sujuk', 'kolbasz', 'kolbászt', 'szarazkolbasz', 'szárazkolbász', 'virsli', 'virslit', 'parizsi', 'párizsi', 'sertespárizsi'], domain: 'food' },
    { id: 'ham', en: 'Ham', ar: 'لحم مبرد', hu: 'sonka', aliases: ['ham', 'لحم مبرد', 'هام', 'sonka', 'sonkat', 'selyemsonka', 'pulykamell sonka', 'szendvicssonka'], domain: 'food' },
    { id: 'salami', en: 'Salami', ar: 'سلامي', hu: 'szalámi', aliases: ['salami', 'سلامي', 'salamy', 'szalami', 'szalámi', 'teliszalami', 'téliszalámi'], domain: 'food' },
    { id: 'pasta', en: 'Pasta', ar: 'معكرونة', hu: 'tészta', aliases: ['pasta', 'معكرونة', 'مكرونة', 'باستا', 'makaruna', 'makarona', 'teszta', 'tésztát', 'szarazteszta', 'spagetti', 'spaghetti', 'penne', 'fusili', 'makaron'], domain: 'food' },
    { id: 'soap', en: 'Soap', ar: 'صابون', hu: 'szappan', aliases: ['soap', 'soaps', 'صابون', 'sabun', 'szappan', 'szappant', 'kremsszappan', 'folyekony szappan'], domain: 'personal' },
    { id: 'detergent', en: 'Laundry detergent', ar: 'منظف', hu: 'mosószer', aliases: ['detergent', 'laundry detergent', 'منظف', 'مسحوق غسيل', 'منظفات', 'munazzif', 'mososzer', 'mosószert', 'mosopor', 'mosópor', 'mosokapszula', 'mosókapszula', 'folyekony mososzer'], domain: 'household' },
    { id: 'dish_soap', en: 'Dish soap', ar: 'سائل غسيل الصحون', hu: 'mosogatószer', aliases: ['dish soap', 'washing up liquid', 'سائل غسيل الصحون', 'سائل جلي', 'mosogatoszer', 'mosogatószert'], domain: 'household', label: false },
    { id: 'shampoo', en: 'Shampoo', ar: 'شامبو', hu: 'sampon', aliases: ['shampoo', 'shampoos', 'شامبو', 'shambu', 'sampon', 'sampont', 'hajsampon'], domain: 'personal' },
    { id: 'baby_shampoo', en: 'Baby shampoo', ar: 'شامبو أطفال', hu: 'babasampon', aliases: ['baby shampoo', 'شامبو أطفال', 'babasampon', 'baby sampon'], domain: 'baby', label: false },
    { id: 'toothpaste', en: 'Toothpaste', ar: 'معجون أسنان', hu: 'fogkrém', aliases: ['toothpaste', 'معجون أسنان', 'معجون اسنان', 'majun asnan', 'fogkrem', 'fogkrémet', 'gyermek fogkrém'], domain: 'personal' },
    { id: 'toothbrush', en: 'Toothbrush', ar: 'فرشاة أسنان', hu: 'fogkefe', aliases: ['toothbrush', 'فرشاة أسنان', 'furshat asnan', 'fogkefe', 'fogkefét', 'gyermek fogkefe'], domain: 'personal', label: false },
    { id: 'tissue', en: 'Tissue', ar: 'مناديل ورقية', hu: 'papír zsebkendő', aliases: ['tissue', 'paper tissue', 'مناديل ورقية', 'مناديل', 'papir zsebkendo', 'zsebkendo', 'zsebkendő'], domain: 'household' },
    { id: 'toilet_paper', en: 'Toilet paper', ar: 'ورق صحي', hu: 'toalettpapír', aliases: ['toilet paper', 'toilet tissue', 'ورق صحي', 'ورق تواليت', 'waraq sihi', 'toalettpapir', 'toalettpapír', 'wc papir', 'wc papír', 'papir zsebkendo', 'papír zsebkendő'], domain: 'household' },
    { id: 'paper_towel', en: 'Paper towel', ar: 'مناشف ورقية', hu: 'papír kéztörlő', aliases: ['paper towel', 'kitchen towel', 'مناشف ورقية', 'papir keztorlo', 'papír kéztörlő', 'papir torlo'], domain: 'household', label: false },
    { id: 'diaper', en: 'Diaper', ar: 'حفاض', hu: 'pelenka', aliases: ['diaper', 'diapers', 'nappy', 'حفاض', 'حفاضات', 'hafad', 'hafadat', 'pelenka', 'pelenkát', 'bugyipelenka', 'nadragpelenka', 'nadrágpelenka'], domain: 'baby' },
    { id: 'cocoa', en: 'Cocoa powder', ar: 'كاكاو', hu: 'kakaópor', aliases: ['cocoa', 'cocoa powder', 'كاكاو', 'كاكاو بودرة', 'kakao', 'kakaopor', 'kakaópor', 'kakaos'], domain: 'food', label: false },
    { id: 'chocolate', en: 'Chocolate', ar: 'شوكولاتة', hu: 'csokoládé', aliases: ['chocolate', 'شوكولاتة', 'شوكولا', 'shukulata', 'csokolade', 'csokoládé', 'csokit'], domain: 'food' },
    { id: 'honey', en: 'Honey', ar: 'عسل', hu: 'méz', aliases: ['honey', 'عسل', 'asal', 'mez', 'méz', 'mezes', 'mézes'], domain: 'food' },
    { id: 'jam', en: 'Jam', ar: 'مربى', hu: 'lekvár', aliases: ['jam', 'marmalade', 'مربى', 'murabba', 'lekvar', 'lekvár', 'dzsem', 'gyümölcslekvár'], domain: 'food' },
    { id: 'juice', en: 'Juice', ar: 'عصير', hu: 'gyümölcslé', aliases: ['juice', 'عصير', 'عصائر', 'asir', 'gyumolcsle', 'gyümölcslé', 'almalé', 'almale', 'narancslé', 'narancsle', 'alma le', 'narancs le'], domain: 'food' },
    { id: 'soft_drink', en: 'Soft drink', ar: 'مشروب غازي', hu: 'üdítő', aliases: ['soft drink', 'soda', 'مشروب غازي', 'مشروبات غازية', 'صودا', 'mashrub ghazi', 'udito', 'üdítő', 'uditot'], domain: 'food', label: false },
    { id: 'cream', en: 'Cream', ar: 'كريمة', hu: 'tejszín', aliases: ['cream', 'cooking cream', 'كريمة', 'كريمة طبخ', 'karima', 'tejszin', 'tejszín', 'fozotejszin', 'főzőtejszín', 'habtejszin', 'habtejszín'], domain: 'food' },
    { id: 'sour_cream', en: 'Sour cream', ar: 'قشطة', hu: 'tejföl', aliases: ['sour cream', 'قشطة', 'قشده', 'qishta', 'tejfol', 'tejföl', 'tejfölös', 'tejfolt'], domain: 'food' },
    { id: 'cottage_cheese', en: 'Cottage cheese', ar: 'جبن قريش', hu: 'túró', aliases: ['cottage cheese', 'جبن قريش', 'جبنة قريش', 'jubn qarish', 'turo', 'túró', 'turot', 'tehenturo', 'tehéntúró', 'turos'], domain: 'food' },
    { id: 'turo_dessert', en: 'Túró dessert', ar: 'حلوى الجبن', hu: 'túródesszert', aliases: ['turo dessert', 'túródesszert', 'turodesszert', 'túró rudi', 'turo rudi'], domain: 'food', label: false },
    { id: 'margarine', en: 'Margarine', ar: 'سمن نباتي', hu: 'margarin', aliases: ['margarine', 'margarin', 'سمن نباتي', 'مارجرين', 'samn nabati', 'margarint', 'sutomargarin', 'sütőmargarin', 'kenomargarin', 'kenőmargarin'], domain: 'food' },
    { id: 'ketchup', en: 'Ketchup', ar: 'كاتشب', hu: 'ketchup', aliases: ['ketchup', 'كاتشب', 'katshub', 'paradicsompüré'], domain: 'food' },
    { id: 'mayonnaise', en: 'Mayonnaise', ar: 'مايونيز', hu: 'majonéz', aliases: ['mayonnaise', 'مايونيز', 'mayuniz', 'majonez', 'majonéz'], domain: 'food' },
    { id: 'mustard', en: 'Mustard', ar: 'خردل', hu: 'mustár', aliases: ['mustard', 'خردل', 'khardal', 'mustar', 'mustár'], domain: 'food' },
    { id: 'spices', en: 'Spices', ar: 'بهارات', hu: 'fűszer', aliases: ['spices', 'spice', 'بهارات', 'توابل', 'baharat', 'fűszer', 'fuszer', 'fuszerek'], domain: 'food' },
    { id: 'black_pepper', en: 'Black pepper', ar: 'فلفل أسود', hu: 'bors', aliases: ['black pepper', 'فلفل أسود', 'filfil aswad', 'bors', 'borst'], domain: 'food', label: false },
    { id: 'lemon', en: 'Lemon', ar: 'ليمون', hu: 'citrom', aliases: ['lemon', 'ليمون', 'laymun', 'citrom', 'citromot'], domain: 'food' },
    { id: 'strawberry', en: 'Strawberry', ar: 'فراولة', hu: 'eper', aliases: ['strawberry', 'strawberries', 'فراولة', 'farawla', 'eper', 'epret', 'epres'], domain: 'food' },
    { id: 'mango', en: 'Mango', ar: 'مانجو', hu: 'mangó', aliases: ['mango', 'مانجو', 'mangga', 'mangot', 'mangoval'], domain: 'food' },
    { id: 'grapes', en: 'Grapes', ar: 'عنب', hu: 'szőlő', aliases: ['grapes', 'grape', 'عنب', 'inab', 'szolo', 'szőlő', 'szolot'], domain: 'food' },
    { id: 'watermelon', en: 'Watermelon', ar: 'بطيخ', hu: 'görögdinnye', aliases: ['watermelon', 'بطيخ', 'battikh', 'gorogdinnye', 'görögdinnye'], domain: 'food' },
    { id: 'carrot', en: 'Carrot', ar: 'جزر', hu: 'sárgarépa', aliases: ['carrot', 'carrots', 'جزر', 'jazar', 'sargarepa', 'sárgarépa', 'sargarepat'], domain: 'food' },
    { id: 'cabbage', en: 'Cabbage', ar: 'ملفوف', hu: 'káposzta', aliases: ['cabbage', 'ملفوف', 'malfuf', 'kaposzta', 'káposzta'], domain: 'food' },
    { id: 'lettuce', en: 'Lettuce', ar: 'خس', hu: 'saláta', aliases: ['lettuce', 'خس', 'khass', 'salata', 'saláta', 'salatat'], domain: 'food' },
    { id: 'peas', en: 'Peas', ar: 'بازلاء', hu: 'borsó', aliases: ['peas', 'pea', 'بازلاء', 'بسلة', 'bazila', 'borso', 'borsó', 'zoldborso', 'zöldborsó'], domain: 'food' },
    { id: 'beans', en: 'Beans', ar: 'فاصوليا', hu: 'bab', aliases: ['beans', 'bean', 'فاصوليا', 'fasulya', 'bab', 'babot'], domain: 'food' },
    { id: 'lentils', en: 'Lentils', ar: 'عدس', hu: 'lencse', aliases: ['lentils', 'lentil', 'عدس', 'adas', 'lencse', 'lencset'], domain: 'food' },
    { id: 'nuts', en: 'Nuts', ar: 'مكسرات', hu: 'mogyoró', aliases: ['nuts', 'nut', 'مكسرات', 'mukassarat', 'mogyoro', 'mogyoró', 'foldimogyoro', 'földimogyoró', 'dio', 'dió'], domain: 'food' },
    { id: 'peanut_butter', en: 'Peanut butter', ar: 'زبدة الفول السوداني', hu: 'mogyoróvaj', aliases: ['peanut butter', 'زبدة الفول السوداني', 'zubdat alful', 'mogyorovaj', 'mogyoróvaj'], domain: 'food', label: false },
    { id: 'cookies', en: 'Cookies', ar: 'بسكويت', hu: 'keksz', aliases: ['cookies', 'cookie', 'biscuit', 'بسكويت', 'بسكوت', 'baskawit', 'keksz', 'kekszet', 'haztartasi keksz'], domain: 'food' },
    { id: 'ice_cream', en: 'Ice cream', ar: 'مثلجات', hu: 'fagylalt', aliases: ['ice cream', 'مثلجات', 'آيس كريم', 'muthallajat', 'fagylalt', 'fagylaltot'], domain: 'food', label: false },
    { id: 'frozen_vegetables', en: 'Frozen vegetables', ar: 'خضار مجمدة', hu: 'gyorsfagyasztott zöldség', aliases: ['frozen vegetables', 'خضار مجمدة', 'khudar mujammada', 'gyorsfagyasztott zoldseg', 'gyorsfagyasztott zöldség', 'gyorsfagyasztott'], domain: 'food', label: false },
    { id: 'rice_milk', en: 'Rice milk', ar: 'حليب أرز', hu: 'rizsital', aliases: ['rice milk', 'حليب أرز', 'halib ruz', 'rizsital', 'rizs ital'], domain: 'food', label: false },
    { id: 'oat_milk', en: 'Oat milk', ar: 'حليب شوفان', hu: 'zabital', aliases: ['oat milk', 'حليب شوفان', 'halib shufan', 'zabital', 'zab ital'], domain: 'food', label: false },
    { id: 'soy_milk', en: 'Soy milk', ar: 'حليب صويا', hu: 'szójatej', aliases: ['soy milk', 'soya milk', 'حليب صويا', 'حليب الصويا', 'halib soya', 'szojatej', 'szójatej'], domain: 'food', label: false },
    { id: 'razor', en: 'Razor', ar: 'شفرة حلاقة', hu: 'borotva', aliases: ['razor', 'razors', 'شفرة حلاقة', 'شفرة', 'shafra', 'borotva', 'borotvat', 'eldobhato borotva'], domain: 'personal', label: false },
    { id: 'shaving_foam', en: 'Shaving foam', ar: 'رغوة حلاقة', hu: 'borotvahab', aliases: ['shaving foam', 'shaving gel', 'رغوة حلاقة', 'رغوة', 'raghwa', 'borotvahab', 'borotvazsele', 'borotvazselé'], domain: 'personal', label: false },
    { id: 'deodorant', en: 'Deodorant', ar: 'مزيل عرق', hu: 'dezodor', aliases: ['deodorant', 'مزيل عرق', 'مزيل', 'muzil', 'dezodor', 'dezodort', 'izzadasgatlo', 'izzadásgátló'], domain: 'personal' },
    { id: 'body_lotion', en: 'Body lotion', ar: 'لوشن الجسم', hu: 'testápoló', aliases: ['body lotion', 'lotion', 'لوشن الجسم', 'لوشن', 'testapolo', 'testápoló'], domain: 'personal', label: false },
    { id: 'bath_foam', en: 'Bath foam', ar: 'رغوة الحمام', hu: 'tusfürdő', aliases: ['bath foam', 'shower gel', 'رغوة الحمام', 'جل استحمام', 'tusfurdo', 'tusfürdő'], domain: 'personal', label: false },
    { id: 'sanitary_pads', en: 'Sanitary pads', ar: 'فوط صحية', hu: 'betét', aliases: ['sanitary pads', 'sanitary pad', 'فوط صحية', 'فوط', 'fuwat', 'betet', 'betét', 'tisztasagi betet', 'egeszsegugyi betet'], domain: 'personal', label: false },
    { id: 'baby_formula', en: 'Baby formula', ar: 'حليب أطفال', hu: 'tápszer', aliases: ['baby formula', 'infant formula', 'حليب أطفال', 'حليب الأطفال', 'halib atfal', 'tapszer', 'tápszer'], domain: 'baby', label: false },
    { id: 'baby_food', en: 'Baby food', ar: 'طعام أطفال', hu: 'bébiétel', aliases: ['baby food', 'طعام أطفال', 'طعام الأطفال', 'taam atfal', 'bebietel', 'bébiétel', 'bebi etel'], domain: 'baby', label: false },
    { id: 'aluminum_foil', en: 'Aluminum foil', ar: 'ورق ألمنيوم', hu: 'alufólia', aliases: ['aluminum foil', 'aluminium foil', 'ورق ألمنيوم', 'ورق قصدير', 'alufolia', 'alufólia'], domain: 'household', label: false },
    { id: 'fabric_softener', en: 'Fabric softener', ar: 'منعم الملابس', hu: 'öblítő', aliases: ['fabric softener', 'منعم الملابس', 'منعم', 'munaim', 'oblito', 'öblítő'], domain: 'household', label: false },
    { id: 'bleach', en: 'Bleach', ar: 'مبيض', hu: 'fehérítő', aliases: ['bleach', 'مبيض', 'mubayyid', 'feherito', 'fehérítő'], domain: 'household', label: false },
    { id: 'dishwasher_tablets', en: 'Dishwasher tablets', ar: 'أقراص غسيل الصحون', hu: 'mosogatógép tabletta', aliases: ['dishwasher tablets', 'dishwasher tablet', 'أقراص غسيل الصحون', 'mosogatogep tabletta', 'mosogatógép tabletta', 'mosogato tabletta'], domain: 'household', label: false },
    { id: 'toilet_cleaner', en: 'Toilet cleaner', ar: 'منظف المرحاض', hu: 'wc tisztító', aliases: ['toilet cleaner', 'منظف المرحاض', 'munazzif almirhad', 'wc tisztito', 'wc tisztító'], domain: 'household', label: false },
    { id: 'surface_cleaner', en: 'Surface cleaner', ar: 'منظف الأسطح', hu: 'tisztítószer', aliases: ['surface cleaner', 'all purpose cleaner', 'منظف الأسطح', 'tisztitoszer', 'tisztítószer', 'altalanos tisztitoszer', 'általános tisztítószer'], domain: 'household', label: false },
    { id: 'mouthwash', en: 'Mouthwash', ar: 'غسول فم', hu: 'szájvíz', aliases: ['mouthwash', 'غسول فم', 'ghasul fam', 'szajviz', 'szájvíz'], domain: 'personal', label: false },
    { id: 'conditioner', en: 'Conditioner', ar: 'بلسم', hu: 'balzsam', aliases: ['conditioner', 'hair conditioner', 'بلسم', 'balsam', 'balzsam'], domain: 'personal', label: false },
    { id: 'hair_dye', en: 'Hair dye', ar: 'صبغة شعر', hu: 'hajfesték', aliases: ['hair dye', 'صبغة شعر', 'صبغة', 'sibgha', 'hajfestek', 'hajfesték'], domain: 'personal', label: false },
    { id: 'candles', en: 'Candles', ar: 'شموع', hu: 'gyertya', aliases: ['candles', 'candle', 'شموع', 'shumu', 'gyertya', 'gyertyat'], domain: 'household', label: false },
    { id: 'matches', en: 'Matches', ar: 'أعواد ثقاب', hu: 'gyufa', aliases: ['matches', 'matchsticks', 'أعواد ثقاب', 'ثقاب', 'aawad thiqab', 'gyufa'], domain: 'household', label: false },
    { id: 'batteries', en: 'Batteries', ar: 'بطاريات', hu: 'elem', aliases: ['batteries', 'battery', 'بطاريات', 'بطارية', 'battariyat', 'elem', 'elemet'], domain: 'household', label: false },
    { id: 'light_bulb', en: 'Light bulb', ar: 'مصباح', hu: 'izzó', aliases: ['light bulb', 'bulb', 'مصباح', 'لمبة', 'misbah', 'izzo', 'izzó'], domain: 'household', label: false },
    { id: 'garbage_bags', en: 'Garbage bags', ar: 'أكياس قمامة', hu: 'szemétzsák', aliases: ['garbage bags', 'trash bags', 'أكياس قمامة', 'أكياس', 'akiyas', 'szemetzsak', 'szemétzsák'], domain: 'household', label: false },
    { id: 'tv', en: 'TV', ar: 'تلفزيون', hu: 'televízió', aliases: ['tv', 'television', 'smart tv', 'تلفزيون', 'تلفاز', 'شاشة', 'televizio', 'televízió', 'televizor'], domain: 'electronics', categoryLabel: { en: 'Electronics', ar: 'إلكترونيات' } },
    { id: 'phone', en: 'Phone', ar: 'موبايل', hu: 'mobiltelefon', aliases: ['phone', 'smartphone', 'mobile', 'mobile phone', 'هاتف', 'موبايل', 'جوال', 'hatif', 'mobail', 'telefon', 'mobiltelefon', 'okostelefon', 'mobil'], domain: 'electronics', categoryLabel: { en: 'Electronics', ar: 'إلكترونيات' } },
    { id: 'laptop', en: 'Laptop', ar: 'لابتوب', hu: 'laptop', aliases: ['laptop', 'notebook', 'computer', 'لابتوب', 'كمبيوتر', 'حاسوب', 'laptop', 'szamitogep', 'számítógép'], domain: 'electronics', categoryLabel: { en: 'Electronics', ar: 'إلكترونيات' } },
    { id: 'slipper', en: 'Slipper', ar: 'شبشب', hu: 'papucs', aliases: ['slipper', 'slippers', 'house slipper', 'شبشب', 'شبشب منزلي', 'shibshib', 'papucs', 'papucsot'], domain: 'shoes', categoryLabel: { en: 'Shoes', ar: 'أحذية' } },
    { id: 'jacket', en: 'Jacket', ar: 'جاكيت', hu: 'dzseki', aliases: ['jacket', 'jackets', 'coat', 'جاكيت', 'سترة', 'jaket', 'dzseki', 'kabát', 'kabat'], domain: 'fashion', categoryLabel: { en: 'Fashion', ar: 'ملابس' } },
    { id: 'shoes', en: 'Shoes', ar: 'أحذية', hu: 'cipő', aliases: ['shoes', 'shoe', 'footwear', 'أحذية', 'حذاء', 'ahdiya', 'hida', 'cipo', 'cipő', 'cipot'], domain: 'shoes', categoryLabel: { en: 'Shoes', ar: 'أحذية' } },
    { id: 'shirt', en: 'Shirt', ar: 'قميص', hu: 'ing', aliases: ['shirt', 'shirts', 't-shirt', 'tshirt', 'قميص', 'قمصان', 'qamis', 'ing', 'inget', 'polo'], domain: 'fashion', categoryLabel: { en: 'Fashion', ar: 'ملابس' } },
    { id: 'trousers', en: 'Trousers', ar: 'بنطال', hu: 'nadrág', aliases: ['trousers', 'pants', 'jeans', 'بنطال', 'سروال', 'بنطلون', 'bantal', 'nadrag', 'nadrág', 'farmer'], domain: 'fashion', categoryLabel: { en: 'Fashion', ar: 'ملابس' } },
    { id: 'dress', en: 'Dress', ar: 'فستان', hu: 'ruha', aliases: ['dress', 'dresses', 'فستان', 'فساتين', 'fustan', 'ruha', 'ruhat'], domain: 'fashion', categoryLabel: { en: 'Fashion', ar: 'ملابس' } },
    { id: 'home', en: 'Home goods', ar: 'مستلزمات المنزل', hu: 'lakberendezés', aliases: ['home', 'home goods', 'furniture', 'منزل', 'أثاث', 'مفروشات', 'asath', 'lakberendezes', 'lakberendezés', 'butor', 'bútor'], domain: 'home', categoryLabel: { en: 'Home', ar: 'المنزل' } },
    { id: 'refrigerator', en: 'Refrigerator', ar: 'ثلاجة', hu: 'hűtőszekrény', aliases: ['refrigerator', 'fridge', 'ثلاجة', 'براد', 'thallaja', 'hutoszekreny', 'hűtőszekrény', 'huto'], domain: 'home', categoryLabel: { en: 'Home appliances', ar: 'أجهزة منزلية' } },
    { id: 'washing_machine', en: 'Washing machine', ar: 'غسالة', hu: 'mosógép', aliases: ['washing machine', 'washer', 'غسالة', 'غساله', 'ghassala', 'mosogep', 'mosógép'], domain: 'home', categoryLabel: { en: 'Home appliances', ar: 'أجهزة منزلية' } },
    { id: 'medicine', en: 'Medicine', ar: 'دواء', hu: 'gyógyszer', aliases: ['medicine', 'medicines', 'drug', 'دواء', 'أدوية', 'دوا', 'dawa', 'gyogyszer', 'gyógyszer'], domain: 'pharmacy', categoryLabel: { en: 'Pharmacy', ar: 'صيدلية' } },
    { id: 'vitamins', en: 'Vitamins', ar: 'فيتامينات', hu: 'vitamin', aliases: ['vitamins', 'vitamin', 'فيتامينات', 'فيتامين', 'vitaminok', 'vitaminok'], domain: 'pharmacy', categoryLabel: { en: 'Pharmacy', ar: 'صيدلية' } },
    { id: 'tools', en: 'Tools', ar: 'أدوات', hu: 'szerszám', aliases: ['tools', 'tool', 'أدوات', 'عدة', 'adawat', 'szerszam', 'szerszám', 'szerszamok'], domain: 'tools', categoryLabel: { en: 'Tools', ar: 'أدوات' } },
    { id: 'drill', en: 'Drill', ar: 'مثقاب', hu: 'fúrógép', aliases: ['drill', 'مثقاب', 'دريل', 'mithqab', 'furogep', 'fúrógép', 'furo'], domain: 'tools', categoryLabel: { en: 'Tools', ar: 'أدوات' } },
    { id: 'screwdriver', en: 'Screwdriver', ar: 'مفك براغي', hu: 'csavarhúzó', aliases: ['screwdriver', 'مفك براغي', 'مفك', 'mifak', 'csavarhuzo', 'csavarhúzó'], domain: 'tools', categoryLabel: { en: 'Tools', ar: 'أدوات' } }
  ];
  const CATEGORY_LABELS = {
    'Hús, hal, felvágott': { en: 'Meat, fish & deli', ar: 'لحوم وأسماك ومقطعات' },
    'Szépség és higiénia': { en: 'Beauty & hygiene', ar: 'جمال ونظافة' },
    'Tartós élelmiszerek, italok': { en: 'Pantry & drinks', ar: 'أطعمة جافة ومشروبات' },
    'Tejtermék, sajt, tojás': { en: 'Dairy, cheese & eggs', ar: 'ألبان وأجبان وبيض' },
    'Speciális étrend': { en: 'Special diet', ar: 'أغذية خاصة' },
    'Háztartás': { en: 'Household', ar: 'مستلزمات منزلية' },
    'Baba': { en: 'Baby', ar: 'مستلزمات أطفال' },
    'Pékáru': { en: 'Bakery', ar: 'مخبوزات' },
    'Zöldség, gyümölcs': { en: 'Fruit & vegetables', ar: 'خضار وفواكه' }
  };
  const DOMAIN_CATS = {
    food: ['Hús, hal, felvágott', 'Tartós élelmiszerek, italok', 'Tejtermék, sajt, tojás', 'Speciális étrend', 'Pékáru', 'Zöldség, gyümölcs', 'Baba'],
    personal: ['Szépség és higiénia', 'Baba'],
    household: ['Háztartás'],
    beauty: ['Szépség és higiénia'],
    baby: ['Baba'],
    electronics: [],
    fashion: [],
    shoes: [],
    home: [],
    pharmacy: [],
    tools: [],
    any: null
  };
  const DOMAIN_LABELS = {
    food: { en: 'Food & groceries', ar: 'أغذية وبقالة' },
    personal: { en: 'Drugstore & personal care', ar: 'صيدلية وعناية شخصية' },
    household: { en: 'Household', ar: 'مستلزمات منزلية' },
    beauty: { en: 'Beauty & hygiene', ar: 'جمال ونظافة' },
    baby: { en: 'Baby', ar: 'مستلزمات أطفال' },
    electronics: { en: 'Electronics', ar: 'إلكترونيات' },
    fashion: { en: 'Fashion', ar: 'ملابس' },
    shoes: { en: 'Shoes', ar: 'أحذية' },
    home: { en: 'Home', ar: 'المنزل' },
    pharmacy: { en: 'Pharmacy', ar: 'صيدلية' },
    tools: { en: 'Tools', ar: 'أدوات' },
    any: { en: 'this category', ar: 'هذه الفئة' }
  };
  // Only map a missing variant to a genuinely related base category. Whole milk is
  // a dairy-milk fat variant; plant milks are intentionally not mapped to dairy milk.
  const CLOSEST_ALTERNATIVE_BASE = {
    whole_milk: 'milk'
  };
  // Hungarian case/possessive suffixes we tolerate after a stem (never arbitrary substring matching).
  const HU_SUFFIXES = new Set(['t', 'ot', 'et', 'at', 'ok', 'ak', 'ek', 'k', 'ban', 'ben', 'ba', 'be', 'bol', 'rol', 'tol', 'nak', 'nek', 'val', 'vel', 'sal', 'sel', 'nal', 'nel', 'kent', 'ig', 'ra', 're', 'on', 'en', 'ul', 'e', 'a', 'ai', 'ei', 'jai', 'jei', 'ja', 'je', 'jel', 'hoz', 'hez', 'ert', 'kepp', 'enek', 'anak', 'unk', 'juk', 'uk', 'ainak', 'einek', 'aink', 'eink', 'aitok', 'eitek', 'aik', 'eik', 'tal', 'tel', 'ral', 'rel', 'jal']);
  const STOP_WORDS = new Set(['a', 'an', 'the', 'of', 'for', 'some', 'az', 'egy', 'es', 'és', 'من', 'في', 'مع', 'ال']);
  let SEARCH_INDEX = null;
  function formatSearchToken(t) { return String(t || '').replace(/\u066B/g, '.'); }
  function tokenMatchesAlias(token, alias) {
    if (!token || !alias) return false;
    if (token === alias) return true;
    if (alias.length < 3) return false;
    if (token.startsWith(alias)) {
      const rem = token.slice(alias.length);
      if (HU_SUFFIXES.has(rem)) return true;
    }
    if (token.endsWith(alias) && token.length - alias.length >= 2) return true;
    return false;
  }
  function phraseMatchesTokens(tokens, phraseTokens) {
    if (!phraseTokens.length || tokens.length < phraseTokens.length) return false;
    for (let i = 0; i <= tokens.length - phraseTokens.length; i++) {
      let ok = true;
      for (let j = 0; j < phraseTokens.length; j++) {
        if (!tokenMatchesAlias(tokens[i + j], phraseTokens[j])) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  }
  function getSearchIndex() {
    if (SEARCH_INDEX) return SEARCH_INDEX;
    const entries = TRILINGUAL_DICTIONARY.map((entry) => {
      const canonical = [entry.ar, entry.en, entry.hu].filter(Boolean);
      const aliases = [...new Set([...canonical, ...(entry.aliases || [])].map(normText).filter(Boolean))];
      return { ...entry, _aliases: aliases, _canon: { AR: normText(entry.ar || ''), EN: normText(entry.en || ''), HU: normText(entry.hu || '') } };
    });
    const phraseIndex = new Map();
    const tokenIndex = new Map();
    for (const entry of entries) {
      for (const alias of entry._aliases) {
        if (alias.includes(' ')) {
          if (!phraseIndex.has(alias)) phraseIndex.set(alias, entry);
        } else if (!tokenIndex.has(alias)) {
          tokenIndex.set(alias, entry);
        }
      }
    }
    SEARCH_INDEX = { entries, phraseIndex, tokenIndex };
    return SEARCH_INDEX;
  }
  function findTokenEntry(token) {
    const idx = getSearchIndex();
    let entry = idx.tokenIndex.get(token);
    if (!entry && /^[\u0600-\u06FF]/.test(token) && token.startsWith('ال') && token.length > 3) {
      entry = idx.tokenIndex.get(token.slice(2));
    }
    return entry || null;
  }
  function displayTokenForQuery(raw, fallback) {
    const s = (raw || '').toString().trim().replace(/^["'“”]+|["'“”.,;:!?]+$/g, '');
    return s || formatSearchToken(fallback);
  }
  function makeEntryGroup(entry, rawMatched, queryLang) {
    const order = queryLang === 'ar' ? ['AR', 'EN', 'HU'] : queryLang === 'hu' ? ['HU', 'EN', 'AR'] : ['EN', 'HU', 'AR'];
    const canon = { AR: entry.ar, EN: entry.en, HU: entry.hu };
    const pills = [];
    const addPill = (lang, text) => {
      const clean = (text || '').toString().trim();
      if (!clean) return;
      if (!pills.some((p) => p.lang === lang && p.text.toLowerCase() === clean.toLowerCase())) pills.push({ lang, text: clean });
    };
    const rawClean = displayTokenForQuery(rawMatched, '');
    const rawLang = /[\u0600-\u06FF]/.test(rawClean) ? 'AR' : (queryLang === 'hu' ? 'HU' : 'EN');
    if (rawClean) {
      const rawNorm = normText(rawClean);
      const canonicalNorm = entry._canon[rawLang] || '';
      const canonicalDisplay = (rawLang === 'AR' ? entry.ar : rawLang === 'HU' ? entry.hu : entry.en) || '';
      if (rawNorm && rawNorm !== canonicalNorm && rawClean.toLowerCase() !== canonicalDisplay.toLowerCase()) addPill(rawLang, rawClean);
    }
    for (const lang of order) addPill(lang, canon[lang]);
    return { entryId: entry.id, entry, aliases: entry._aliases, pills, displayTerms: pills.map((p) => p.text), domain: entry.domain || 'any', excludeCats: entry.excludeCats || [], label: entry.label !== false };
  }
  function makeLiteralGroup(token, rawMatched) {
    const isNum = /^[0-9\u066B]+$/.test(token);
    const text = isNum ? formatSearchToken(token) : displayTokenForQuery(rawMatched, token);
    return { entryId: null, entry: null, aliases: [token], pills: [{ lang: isNum ? '#' : 'WORD', text }], displayTerms: [text], domain: 'any', excludeCats: [], literal: true };
  }
  function buildSearchPlan(query) {
    const rawQuery = (query || '').toString().trim();
    const normalized = normText(rawQuery);
    const tokens = normalized ? normalized.split(' ').filter(Boolean) : [];
    const rawTokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];
    if (!tokens.length) return { query: rawQuery, normalized: '', tokens: [], groups: [], pills: [], displayTerms: [], lang: 'en', storeQuery: rawQuery, hasKnown: false };
    const idx = getSearchIndex();
    const rawForToken = (i, len) => {
      if (rawTokens.length === tokens.length) return rawTokens.slice(i, i + len).join(' ');
      return tokens.slice(i, i + len).join(' ');
    };
    const rawGroups = [];
    let i = 0;
    while (i < tokens.length) {
      let matched = null;
      for (let len = Math.min(4, tokens.length - i); len >= 2; len--) {
        const phrase = tokens.slice(i, i + len).join(' ');
        const entry = idx.phraseIndex.get(phrase);
        if (entry) { matched = { entry, len }; break; }
      }
      if (matched) {
        rawGroups.push({ entry: matched.entry, raw: rawForToken(i, matched.len), token: tokens.slice(i, i + matched.len).join(' ') });
        i += matched.len;
        continue;
      }
      const token = tokens[i];
      const entry = findTokenEntry(token);
      if (entry) rawGroups.push({ entry, raw: rawForToken(i, 1), token });
      else if (!STOP_WORDS.has(token)) rawGroups.push({ entry: null, raw: rawForToken(i, 1), token });
      i++;
    }
    let lang = 'en';
    if (/[\u0600-\u06FF]/.test(rawQuery)) lang = 'ar';
    else {
      const known = rawGroups.filter((g) => g.entry);
      if (known.length) {
        const allHu = known.every((g) => {
          const t = normText(g.raw);
          return g.entry._canon.HU === t && g.entry._canon.EN !== t;
        });
        if (allHu) lang = 'hu';
      }
    }
    const groups = rawGroups.map((g) => g.entry ? makeEntryGroup(g.entry, g.raw, lang) : makeLiteralGroup(g.token, g.raw));
    const pills = [];
    for (const g of groups) {
      for (const p of g.pills) {
        if (!pills.some((x) => x.lang === p.lang && x.text.toLowerCase() === p.text.toLowerCase())) pills.push(p);
      }
    }
    const displayTerms = pills.map((p) => p.text);
    const storeTerms = groups.map((g) => g.entry ? g.entry.hu : g.displayTerms[0]).filter(Boolean);
    const categoryLabel = groups.map((g) => g.entry && (g.entry.categoryLabel || DOMAIN_LABELS[g.entry.domain])).find(Boolean) || null;
    return { query: rawQuery, normalized, tokens, groups, pills, displayTerms, lang, storeQuery: storeTerms.join(' ') || rawQuery, hasKnown: groups.some((g) => !!g.entry), categoryLabel };
  }
  function groupMatchesTokens(group, tokens) {
    if (!group.aliases.length) return true;
    return group.aliases.some((alias) => alias.includes(' ') ? phraseMatchesTokens(tokens, alias.split(' ')) : tokens.some((t) => tokenMatchesAlias(t, alias)));
  }
  function productMatchesPlan(prod, plan) {
    if (!plan.groups.length) return true;
    const domains = plan.groups.map((g) => g.domain).filter(Boolean);
    if (domains.length === plan.groups.length && domains.every((d) => d === domains[0]) && Object.hasOwn(DOMAIN_CATS, domains[0])) {
      const allowed = DOMAIN_CATS[domains[0]];
      if (domains[0] !== 'any') {
        if (!allowed) return false;
        if (!allowed.includes(prod.cat)) return false;
      }
    }
    if (plan.groups.some((g) => g.excludeCats && g.excludeCats.includes(prod.cat))) return false;
    const tokens = normText(`${prod.name} ${prod.sub || ''}`).split(' ').filter(Boolean);
    return plan.groups.every((g) => groupMatchesTokens(g, tokens));
  }
  function logMatchesPlan(log, plan) {
    if (!plan.groups.length) return true;
    const tokens = normText(log.name || '').split(' ').filter(Boolean);
    return plan.groups.every((g) => groupMatchesTokens(g, tokens));
  }
  function findBestLabelEntry(text) {
    const tokens = normText(text || '').split(' ').filter(Boolean);
    if (!tokens.length) return null;
    let best = null;
    for (const entry of getSearchIndex().entries) {
      if (entry.label === false) continue;
      for (const alias of entry._aliases) {
        const ok = alias.includes(' ') ? phraseMatchesTokens(tokens, alias.split(' ')) : tokens.some((t) => tokenMatchesAlias(t, alias));
        if (ok) {
          const score = alias.length + (alias.includes(' ') ? 4 : 0);
          if (!best || score > best.score) best = { entry, score };
        }
      }
    }
    return best ? best.entry : null;
  }
  function getProductLabels(prod) {
    const bySub = findBestLabelEntry(prod.sub || '');
    if (bySub) return { en: bySub.en, ar: bySub.ar, hu: bySub.hu, source: 'sub' };
    const byName = findBestLabelEntry(prod.name || '');
    if (byName) return { en: byName.en, ar: byName.ar, hu: byName.hu, source: 'name' };
    const cat = CATEGORY_LABELS[prod.cat] || { en: 'Product', ar: 'منتج' };
    return { en: cat.en, ar: cat.ar, hu: prod.cat || '', source: 'category' };
  }
  function renderProductLabels(prod, extraClass = '') {
    const labels = getProductLabels(prod);
    return `<div class="prod-labels ${extraClass}" aria-label="Arabic and English product label">
      <span class="lang-chip lang-ar"><b>AR</b> <span dir="rtl" lang="ar">${escHtml(labels.ar)}</span></span>
      <span class="lang-chip lang-en"><b>EN</b> <span>${escHtml(labels.en)}</span></span>
    </div>`;
  }
  function getLowestPrice(p) {
    const vals = Object.values(getMergedPrices(p)).map((s) => Number(s.price)).filter((n) => n > 0);
    return vals.length ? Math.min(...vals) : Infinity;
  }
  function getLowestUnitPrice(p) {
    const best = getLowestPrice(p);
    if (!Number.isFinite(best)) return Infinity;
    const size = parseSize(p.name, p.pkg, p.unit);
    const u = calcUnitPrice(best, size.baseQty, size.baseUnit);
    return u ? u.perUnit : Infinity;
  }
  function getUnitForPrice(p, price) {
    const size = parseSize(p.name, p.pkg, p.unit);
    const u = calcUnitPrice(price, size.baseQty, size.baseUnit);
    return u ? `${fmtHuf(u.perUnit)}/${u.baseUnit}` : '';
  }
  function renderFallbackStoreLinks(query, plan) {
    const q = plan.storeQuery || query;
    const all = [...ALL_STORES, EXTRA_STORES['GVH Árfigyelő'], EXTRA_STORES.Penny];
    return `<details class="fallback-links">
      <summary>Where to check manually (source links only)</summary>
      <div class="link-chips">${all.map((st) => `<a class="link-chip" href="${escHtml(st.url(q))}" title="${escHtml(st.note || `Search ${st.name} live`)}" target="_blank" rel="noopener noreferrer"><span class="store-dot" style="background:${st.color}"></span>${escHtml(st.name)} ↗</a>`).join('')}</div>
    </details>`;
  }

  function fmtHuf(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
    return Math.round(Number(n)).toLocaleString('hu-HU') + ' Ft';
  }
  function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function todayLocalISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  let localIdCounter = 0;
  function makeLocalId(prefix) {
    localIdCounter += 1;
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return `${prefix}-${window.crypto.randomUUID()}`;
    } catch {}
    return `${prefix}-${Date.now()}-${localIdCounter}`;
  }
  function loadJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  // Parse weight/volume/piece from product name or GVH fields
  function parseSize(text, fallbackPkg, fallbackUnit) {
    const s = String(text || '').replace(',', '.');
    let m = s.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|dkg|ml|cl|dl|l|db|pcs)\b/i);
    if (m) {
      const qty = parseFloat(m[1]) * parseFloat(m[2]);
      return normalizeUnit(qty, m[3].toLowerCase());
    }
    m = s.match(/(\d+)\s*(?:x\s*)?(?:pack|packs|pk)\b/i);
    if (m) {
      const qty = parseFloat(m[1]);
      return { baseQty: qty, baseUnit: 'db', display: `${qty} pack` };
    }
    m = s.match(/(?<![\d.]\s)(\d+)\s+(\d)\s*(kg|g|dkg|ml|cl|dl|l)\b/i);
    if (m) {
      const qty = parseFloat(`${m[1]}.${m[2]}`);
      return normalizeUnit(qty, m[3].toLowerCase());
    }
    m = s.match(/(\d+(?:\.\d+)?)\s*(kg|g|dkg|ml|cl|dl|l|db|pcs|lap|tekercs)\b/i);
    if (m) {
      return normalizeUnit(parseFloat(m[1]), m[2].toLowerCase());
    }
    if (fallbackPkg && fallbackUnit) {
      const val = parseFloat(String(fallbackPkg).replace(',', '.'));
      if (!Number.isNaN(val) && val > 0) {
        return normalizeUnit(val, fallbackUnit.toLowerCase());
      }
    }
    return { baseQty: null, baseUnit: 'db', display: 'Unknown — enter quantity' };
  }

  function normalizeUnit(qty, unit) {
    if (unit === 'g') return { baseQty: qty / 1000, baseUnit: 'kg', display: `${qty} g` };
    if (unit === 'dkg') return { baseQty: qty / 100, baseUnit: 'kg', display: `${qty} dkg` };
    if (unit === 'kg') return { baseQty: qty, baseUnit: 'kg', display: `${qty} kg` };
    if (unit === 'ml') return { baseQty: qty / 1000, baseUnit: 'l', display: `${qty} ml` };
    if (unit === 'cl') return { baseQty: qty / 100, baseUnit: 'l', display: `${qty} cl` };
    if (unit === 'dl') return { baseQty: qty / 10, baseUnit: 'l', display: `${qty} dl` };
    if (unit === 'l') return { baseQty: qty, baseUnit: 'l', display: `${qty} L` };
    return { baseQty: qty, baseUnit: 'db', display: `${qty} db` };
  }

  function calcUnitPrice(priceHuf, qty, unit) {
    const u = normalizeUnit(qty, unit);
    if (!u.baseQty || u.baseQty <= 0 || !priceHuf || priceHuf <= 0) return null;
    return { perUnit: priceHuf / u.baseQty, baseUnit: u.baseUnit };
  }

  function getProductUserLogs(prod) {
    const pNorm = normText(prod.name);
    const ean = String(prod.ean || '').trim();
    return state.logs.filter((l) => {
      if (ean && l.ean) return String(l.ean).trim() === ean;
      if (l.productId && prod.id) return l.productId === prod.id;
      const lNorm = normText(l.name);
      return !!(lNorm && pNorm && lNorm === pNorm);
    });
  }

  function getMergedPrices(prod) {
    const merged = {};
    if (prod.stores) {
      for (const [store, info] of Object.entries(prod.stores)) {
        merged[store] = {
          price: info.p,
          unitPrice: null,
          promo: !!info.promo,
          source: 'gvh',
          date: state.seedMeta?.snapshotDate || '2026-12-25'
        };
      }
    }
    const uLogs = getProductUserLogs(prod);
    for (const l of uLogs) {
      const existing = merged[l.store];
      // state.logs is newest-first; keep the first user observation for a tied date.
      if (!existing || l.date > existing.date || (l.date === existing.date && existing.source !== 'user')) {
        merged[l.store] = {
          price: Number(l.price),
          unitPrice: null,
          promo: false,
          source: 'user',
          date: l.date
        };
      }
    }
    return merged;
  }

  function computeVerdict(shelfPrice, prod) {
    const merged = getMergedPrices(prod);
    const prices = Object.values(merged).map((v) => v.price).filter((n) => n > 0).sort((a, b) => a - b);

    if (!shelfPrice || shelfPrice <= 0) {
      return { code: 'WAIT', cls: 'verdict-wait', label: 'ENTER PRICE', reason: 'Type a shelf price (HUF) above to evaluate BUY / WAIT / RIPOFF.' };
    }
    if (!prices.length) {
      return {
        code: 'WAIT',
        cls: 'verdict-wait',
        label: 'CHECK LIVE LINKS',
        reason: 'No GVH Árfigyelő snapshot or local price log for this item yet. Tap Árukereső / eMAG / Alza / Tesco links below to check live prices.'
      };
    }

    const minP = prices[0];
    const maxP = prices[prices.length - 1];
    const mid = Math.floor(prices.length / 2);
    const medianP = prices.length % 2 === 1 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
    const pctVsMin = ((shelfPrice - minP) / minP) * 100;
    const pctVsMed = ((shelfPrice - medianP) / medianP) * 100;

    if (shelfPrice <= minP * 1.05) {
      return {
        code: 'BUY',
        cls: 'verdict-buy',
        label: 'BUY / VEDD MEG',
        reason: `At or within 5% of the lowest tracked reference (${fmtHuf(minP)}). Median across tracked stores: ${fmtHuf(medianP)}.`
      };
    }
    if (shelfPrice >= medianP * 1.22 || shelfPrice >= minP * 1.35) {
      return {
        code: 'RIPOFF',
        cls: 'verdict-ripoff',
        label: 'RIPOFF / LEHÚZÁS',
        reason: `${Math.round(pctVsMin)}% above cheapest tracked shop (${fmtHuf(minP)}) and ${Math.round(pctVsMed)}% above median (${fmtHuf(medianP)}). Max tracked: ${fmtHuf(maxP)}.`
      };
    }
    return {
      code: 'WAIT',
      cls: 'verdict-wait',
      label: 'WAIT / VÁRJ',
      reason: `${Math.round(pctVsMin)}% above cheapest tracked option (${fmtHuf(minP)}). Consider checking the cheaper chain or setting a local target alert.`
    };
  }

  // Initialization
  async function init() {
    document.getElementById('log-date').value = todayLocalISO();
    bindEvents();
    renderCalc();
    mountLandedComparator('standalone-landed-mount', {
      localShop: '',
      localPrice: 0,
      localSourceKind: 'trial',
      onlinePrice: 0,
      presetKey: 'temu'
    });

    try {
      const [prodRes, shopRes] = await Promise.all([
        fetch('./seed-products.json').then((r) => r.json()),
        fetch('./budapest-shops.json').then((r) => r.json())
      ]);
      state.seedMeta = prodRes;
      state.products = prodRes.products || [];
      state.shopsMeta = shopRes;
      state.shops = shopRes.shops || [];

      document.getElementById('kpi-products').textContent = state.products.length;
      const multiCount = state.products.filter((p) => Object.keys(p.stores || {}).length >= 2).length;
      document.getElementById('kpi-multistore').textContent = multiCount;
      document.getElementById('kpi-shops').textContent = state.shops.length;
      updateLocalCounts();
      renderCategoryChips();
      renderSearchExperience(buildSearchPlan(''));
      renderBasket();
      renderHistoryAndAlerts();
      renderMapChainChips();
    } catch (err) {
      document.getElementById('catalog-results').innerHTML = `<div class="notice notice-danger">Failed to load local dataset: ${escHtml(err.message)}</div>`;
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function updateLocalCounts() {
    document.getElementById('basket-count').textContent = state.basket.reduce((a, b) => a + (b.qty || 1), 0);
    document.getElementById('kpi-logged').textContent = state.logs.length;
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Drawers
    document.querySelectorAll('[data-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => toggleDrawer(btn.dataset.drawer));
    });
    document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => closeAllDrawers());
    });

    // Main search
    const searchInput = document.getElementById('main-search-input');
    document.getElementById('main-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      switchTab('sniper');
      runUnifiedSearch(searchInput.value.trim(), true);
    });
    searchInput.addEventListener('input', () => {
      state.currentQuery = searchInput.value.trim();
      if (state.currentQuery && state.selectedCategory !== 'All') {
        state.selectedCategory = 'All';
        renderCategoryChips();
      }
      renderSearchExperience(buildSearchPlan(state.currentQuery));
    });

    document.querySelectorAll('#standalone-landed-presets [data-lpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#standalone-landed-presets .chip').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        const key = btn.dataset.lpreset;
        const curLocal = Number(document.querySelector('#standalone-landed-mount .lc-local-price')?.value) || 0;
        const curOnline = Number(document.querySelector('#standalone-landed-mount .lc-online-price')?.value) || 0;
        const curShop = document.querySelector('#standalone-landed-mount .lc-local-shop')?.value || '';
        const wasEdited = document.getElementById('standalone-landed-mount')?.dataset.localEdited === '1';
        mountLandedComparator('standalone-landed-mount', {
          localShop: curShop,
          localPrice: curLocal,
          localSourceKind: wasEdited ? 'user' : 'trial',
          onlinePrice: curOnline,
          presetKey: key
        });
      });
    });

    // Barcode controls
    document.getElementById('btn-barcode-lookup').addEventListener('click', () => {
      lookupBarcode(document.getElementById('barcode-manual-input').value.trim());
    });
    document.getElementById('barcode-manual-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); lookupBarcode(e.target.value.trim()); }
    });
    document.querySelectorAll('[data-ean]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('barcode-manual-input').value = btn.dataset.ean;
        lookupBarcode(btn.dataset.ean);
      });
    });
    document.getElementById('btn-camera-scan').addEventListener('click', startCameraScan);
    document.getElementById('btn-camera-stop').addEventListener('click', stopCameraScan);

    // Link parser
    document.getElementById('btn-parse-link').addEventListener('click', () => {
      parseStoreLink(document.getElementById('link-paste-input').value.trim());
    });
    document.querySelectorAll('[data-sample-link]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('link-paste-input').value = btn.dataset.sampleLink;
        parseStoreLink(btn.dataset.sampleLink);
      });
    });

    // Unit Calc
    ['calc-a-price', 'calc-a-qty', 'calc-a-unit', 'calc-b-price', 'calc-b-qty', 'calc-b-unit'].forEach((id) => {
      document.getElementById(id).addEventListener('input', renderCalc);
      document.getElementById(id).addEventListener('change', renderCalc);
    });

    // Basket buttons
    document.getElementById('btn-seed-demo-basket').addEventListener('click', seedSampleBasket);
    document.getElementById('btn-clear-basket').addEventListener('click', () => {
      state.basket = [];
      saveJSON(STORAGE_KEYS.basket, state.basket);
      updateLocalCounts();
      renderBasket();
    });

    // Map controls
    document.getElementById('btn-geo-locate').addEventListener('click', locateUserOnMap);
    document.getElementById('btn-map-cheapest').addEventListener('click', highlightCheapestShopOnMap);
    document.getElementById('btn-map-photon').addEventListener('click', searchPhotonMap);

    // Manual numeric price log form
    document.getElementById('manual-price-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('log-name').value.trim();
      const store = document.getElementById('log-store').value;
      const price = Number(document.getElementById('log-price').value);
      const date = document.getElementById('log-date').value || todayLocalISO();
      if (!name || !price) return;
      addPaidPriceLog({ name, store, price, date, ean: /^\d{8,14}$/.test(name) ? name : '' });
      document.getElementById('log-name').value = '';
      document.getElementById('log-price').value = '';
    });

    // Backup / Restore
    document.getElementById('btn-export-data').addEventListener('click', exportLocalData);
    document.getElementById('btn-import-data').addEventListener('click', importLocalData);
  }

  function switchTab(tabId) {
    document.querySelectorAll('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
    if (tabId === 'map') {
      setTimeout(initOrRefreshMap, 60);
    }
    if (tabId === 'basket') renderBasket();
    if (tabId === 'history') renderHistoryAndAlerts();
  }

  function toggleDrawer(name) {
    const target = document.getElementById(`drawer-${name}`);
    if (!target) return;
    const wasOpen = target.classList.contains('open');
    closeAllDrawers();
    if (!wasOpen) {
      target.classList.add('open');
      document.querySelector(`[data-drawer="${name}"]`)?.classList.add('active');
    }
  }

  function closeAllDrawers() {
    try { stopCameraScan(); } catch {}
    document.querySelectorAll('.drawer').forEach((d) => d.classList.remove('open'));
    document.querySelectorAll('[data-drawer]').forEach((b) => b.classList.remove('active'));
  }

  // Category Chips & Catalog
  function renderCategoryChips() {
    const cats = ['All', ...Array.from(new Set(state.products.map((p) => p.cat))).sort()];
    const wrap = document.getElementById('category-chips');
    wrap.innerHTML = cats.map((c) => `
      <button type="button" class="chip ${c === state.selectedCategory ? 'active' : ''}" data-cat="${escHtml(c)}">${escHtml(c)}</button>
    `).join('');
    wrap.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCategory = btn.dataset.cat;
        renderCategoryChips();
        renderCatalog();
      });
    });
  }

  function getSpreadPct(p) {
    const vals = Object.values(p.stores || {}).map((s) => s.p).filter((n) => n > 0);
    if (vals.length < 2) return 0;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return min > 0 ? Math.round(((max - min) / min) * 100) : 0;
  }

  function getOutlierInfo(p) {
    const vals = Object.values(p.stores || {}).map((s) => s.p).filter((n) => n > 0).sort((a, b) => a - b);
    if (vals.length < 2) return { isOutlier: false, spreadPct: 0, ratioToMed: 1 };
    const min = vals[0];
    const max = vals[vals.length - 1];
    const mid = Math.floor(vals.length / 2);
    const median = vals.length % 2 === 1 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    const spreadPct = min > 0 ? ((max - min) / min) * 100 : 0;
    const ratioToMed = median > 0 ? min / median : 1;
    const isOutlier = spreadPct > 200 || ratioToMed < 0.30;
    return { isOutlier, spreadPct: Math.round(spreadPct), ratioToMed };
  }

  function storeColor(name) {
    const all = [...ALL_STORES, ...Object.values(EXTRA_STORES)];
    const hit = all.find((s) => s.name === name);
    return hit ? hit.color : '#64748b';
  }
  function renderMatchedTerms(plan) {
    if (!plan || !plan.pills || !plan.pills.length) return '';
    return `<div class="rec-match" data-testid="matched-terms">
      <span class="rec-match-label">Matched / الكلمات المطابقة:</span>
      ${plan.pills.map((p) => {
        const isAr = p.lang === 'AR';
        const cls = isAr ? 'match-pill lang-ar' : (p.lang === 'EN' ? 'match-pill lang-en' : (p.lang === 'HU' ? 'match-pill lang-hu' : 'match-pill lang-other'));
        return `<span class="${cls}"${isAr ? ' dir="rtl" lang="ar"' : ''}>${escHtml(p.text)}</span>`;
      }).join('<span class="match-dot">·</span>')}
    </div>`;
  }
  function getOnlineRowDefaults(presetKey, basePrice) {
    const preset = LANDED_PRESETS[presetKey];
    if (!preset) return null;
    return {
      presetKey,
      store: preset.storeName,
      item: basePrice,
      taxPct: preset.taxPct,
      shipping: preset.shipping,
      minOrder: preset.minOrder,
      daysMin: preset.daysMin,
      daysMax: preset.daysMax,
      freeShipThreshold: !!preset.freeShipThreshold
    };
  }
  function computeOnlineFromValues(v) {
    const item = Math.max(0, Number(v.item) || 0);
    const taxPct = Math.max(0, Number(v.taxPct) || 0);
    const shippingRaw = Math.max(0, Number(v.shipping) || 0);
    const minOrder = Math.max(0, Number(v.minOrder) || 0);
    const daysMin = Math.max(0, Number(v.daysMin) || 0);
    const daysMax = Math.max(daysMin, Number(v.daysMax) || daysMin);
    const taxAmount = Math.round(item * (taxPct / 100));
    const effectiveShip = (v.freeShipThreshold && minOrder > 0 && item >= minOrder) ? 0 : shippingRaw;
    const minGap = v.freeShipThreshold ? 0 : Math.max(0, minOrder - item);
    const total = item + taxAmount + effectiveShip + minGap;
    return { ...v, item, taxPct, shipping: effectiveShip, shippingRaw, minOrder, minGap, daysMin, daysMax, taxAmount, total };
  }
  function readOnlineRows(basePrice) {
    const section = document.getElementById('online-breakdown-section');
    const rows = section ? Array.from(section.querySelectorAll('.ob-row')) : [];
    if (!rows.length) {
      return Object.keys(LANDED_PRESETS).map((key) => computeOnlineFromValues(getOnlineRowDefaults(key, basePrice)));
    }
    return rows.map((row) => {
      const presetKey = row.dataset.preset;
      const preset = LANDED_PRESETS[presetKey] || {};
      const read = (sel, fallback) => {
        const el = row.querySelector(sel);
        const n = Number(el?.value);
        return Number.isFinite(n) ? n : fallback;
      };
      return computeOnlineFromValues({
        presetKey,
        store: preset.storeName || presetKey,
        item: read('.ob-item', basePrice),
        taxPct: read('.ob-tax', preset.taxPct || 0),
        shipping: read('.ob-ship', preset.shipping || 0),
        minOrder: read('.ob-min', preset.minOrder || 0),
        daysMin: read('.ob-dmin', preset.daysMin || 0),
        daysMax: read('.ob-dmax', preset.daysMax || 0),
        freeShipThreshold: !!preset.freeShipThreshold
      });
    });
  }
  function computeRecommendation(matches, plan) {
    if (!matches || !matches.length) return { best: null, localOptions: [], onlineOptions: [], topProduct: null };
    const top = matches[0];
    const merged = getMergedPrices(top);
    const localOptions = Object.entries(merged)
      .filter(([, info]) => Number.isFinite(Number(info.price)) && Number(info.price) > 0)
      .map(([store, info]) => {
        const price = Number(info.price);
        const isUser = info.source === 'user';
        const date = info.date || state.seedMeta?.snapshotDate || '2026-12-25';
        const source = isUser ? 'User log' : 'GVH Snapshot';
        return {
          kind: 'local',
          store,
          total: price,
          item: price,
          taxAmount: 0,
          shipping: 0,
          minGap: 0,
          daysMin: 0,
          daysMax: 0,
          deliveryDays: 0,
          deliveryLabel: 'In-store pickup · availability unverified',
          source,
          sourceDate: date,
          mathBreakdown: `Shelf ${fmtHuf(price)} + Shipping 0 Ft + Additional VAT 0 Ft = ${fmtHuf(price)} · ${store} · ${isUser ? 'User log' : 'GVH snapshot'} ${date} · availability unverified`
        };
      });
    const onlineOptions = [];
    // Shelf prices and user-entered online estimates are different evidence classes.
    // Do not promote a hypothetical online row to a sourced recommendation.
    const all = [...localOptions].sort((a, b) => {
      if (a.total !== b.total) return a.total - b.total;
      if (a.deliveryDays !== b.deliveryDays) return a.deliveryDays - b.deliveryDays;
      return a.kind === 'local' ? -1 : 1;
    });
    return { best: all[0] || null, localOptions, onlineOptions, topProduct: top };
  }
  function findClosestAlternatives(plan) {
    if (!plan || !Array.isArray(plan.groups) || !plan.groups.length) return null;
    const knownGroups = plan.groups.filter((g) => g.entryId && g.entry);
    const knownIds = [...new Set(knownGroups.map((g) => g.entryId))];
    if (knownIds.length !== 1) return null;
    const sourceEntry = knownGroups[0].entry;
    const baseId = CLOSEST_ALTERNATIVE_BASE[sourceEntry.id] || sourceEntry.id;
    const mapped = baseId !== sourceEntry.id;
    const hasExtraTerms = plan.groups.length > 1 || plan.groups.some((g) => !g.entryId);
    if (!mapped && !hasExtraTerms) return null;
    const baseEntry = getSearchIndex().entries.find((e) => e.id === baseId);
    if (!baseEntry) return null;
    const baseGroup = makeEntryGroup(baseEntry, baseEntry.hu, 'hu');
    const basePlan = {
      query: baseEntry.hu,
      normalized: normText(baseEntry.hu),
      tokens: normText(baseEntry.hu).split(' ').filter(Boolean),
      groups: [baseGroup],
      pills: baseGroup.pills,
      displayTerms: baseGroup.displayTerms,
      lang: 'hu',
      storeQuery: baseEntry.hu,
      hasKnown: true,
      categoryLabel: baseEntry.categoryLabel || DOMAIN_LABELS[baseEntry.domain] || null
    };
    let products = state.products.filter((p) => productMatchesPlan(p, basePlan));
    // Same subtype preference as the main search: "Magic Milk" yogurt is not milk,
    // and chicken baby food is not raw chicken.
    if (['milk', 'chicken', 'rice'].includes(baseEntry.id)) {
      const direct = products.filter((p) => groupMatchesTokens(baseGroup, normText(p.sub || '').split(' ').filter(Boolean)));
      if (direct.length) products = direct;
    }
    const relevance = (p) => {
      const subTokens = normText(p.sub || '').split(' ').filter(Boolean);
      const nameTokens = normText(p.name || '').split(' ').filter(Boolean);
      if (groupMatchesTokens(baseGroup, subTokens)) return 2;
      if (groupMatchesTokens(baseGroup, nameTokens)) return 1;
      return 0;
    };
    products.sort((a, b) => {
      const ra = relevance(a);
      const rb = relevance(b);
      if (ra !== rb) return rb - ra;
      const pa = getLowestPrice(a);
      const pb = getLowestPrice(b);
      if (pa !== pb) return pa - pb;
      return getLowestUnitPrice(a) - getLowestUnitPrice(b);
    });
    return products.length ? { baseEntry, sourceEntry, products } : null;
  }
  function renderClosestAlternatives(plan, query) {
    const data = findClosestAlternatives(plan);
    if (!data) return '';
    const date = state.seedMeta?.snapshotDate || '2026-12-25';
    const visibleProducts = data.products.slice(0, 6);
    const cards = visibleProducts.map((p) => {
      const entries = Object.entries(getMergedPrices(p))
        .filter(([, info]) => Number.isFinite(Number(info.price)) && Number(info.price) > 0)
        .sort((a, b) => a[1].price - b[1].price);
      if (!entries.length) return '';
      const [store, info] = entries[0];
      const unit = getUnitForPrice(p, info.price);
      const storeCount = entries.length;
      const priceDate = info.date || date;
      return `<article class="closest-alt-card" data-testid="closest-alternative" data-alt-id="${escHtml(p.id)}">
        <div class="alt-main">
          <div class="alt-kicker">Alternative · NOT "${escHtml(query)}"</div>
          <h3 class="alt-name">${escHtml(p.name)}</h3>
          ${renderProductLabels(p)}
          <div class="small-muted alt-cat">${escHtml(p.cat || '')}${p.sub ? ' · ' + escHtml(p.sub) : ''}</div>
        </div>
        <div class="alt-price-block">
          <span class="small-muted">Lowest GVH snapshot shelf price</span>
          <strong class="mono alt-price">${fmtHuf(info.price)}</strong>
          <span class="small-muted mono">${escHtml(unit || '')}</span>
          <span class="alt-meta">${storeCount} store${storeCount === 1 ? '' : 's'} in snapshot · cheapest: ${escHtml(store)} · ${escHtml(priceDate)}</span>
        </div>
        <div class="sp-actions alt-actions">
          <button type="button" class="btn btn-sm" data-open-alt="${escHtml(p.id)}">Open this alternative</button>
          <span class="small-muted">Real GVH snapshot item — not the requested product.</span>
        </div>
      </article>`;
    }).filter(Boolean).join('');
    if (!cards) return '';
    const variant = data.sourceEntry.id === 'whole_milk' ? ' (whole milk / 3.5% fat)' : '';
    const baseLabel = `${data.baseEntry.en} · ${data.baseEntry.ar} · ${data.baseEntry.hu}`;
    const moreNote = data.products.length > visibleProducts.length
      ? ` Showing the ${visibleProducts.length} lowest-priced matches out of ${data.products.length}.`
      : '';
    return `<section class="closest-alts" data-testid="closest-alternatives" aria-label="Closest available alternatives, not the exact product">
      <div class="closest-alts-head">
        <div class="closest-alts-title">Closest available in this snapshot — NOT the exact product</div>
        <div class="closest-alts-ar" dir="rtl" lang="ar">الأقرب المتوفر في هذه اللقطة — ليس المنتج المطلوب</div>
      </div>
      <div class="closest-alts-note">The exact request "${escHtml(query)}"${escHtml(variant)} is not in the 500-product GVH snapshot. These are real same-category alternatives (${escHtml(baseLabel)}) — not "${escHtml(query)}" and not a recommendation for it. No price is shown for the exact request.${escHtml(moreNote)}</div>
      <div class="closest-alts-list">${cards}</div>
    </section>`;
  }
  function renderRecommendationCard(plan, matches) {
    const card = document.getElementById('recommendation-card');
    if (!card) return;
    card.style.display = 'block';
    const query = state.currentQuery.trim();
    const matchedHtml = renderMatchedTerms(plan);
    if (!matches || !matches.length) {
      const cat = plan.categoryLabel;
      let msg;
      if (cat) {
        msg = `No verified price found for "${query}" — no matching ${cat.en} price in the available snapshot or connected sources. No prices invented.`;
      } else {
        msg = `"${query}" is not in the GVH grocery/drugstore snapshot (500 products) — no verified price found. No prices invented.`;
      }
      const alternativesHtml = renderClosestAlternatives(plan, query);
      card.dataset.noPrice = 'true';
      card.innerHTML = `
        <div class="rec-head">
          <div>
            <div class="rec-eyebrow">Shelf Price Recommendation <span class="rec-ar" dir="rtl" lang="ar">التوصية: سعر الرف</span></div>
            <h2 class="rec-title">No verified price found</h2>
          </div>
          <span class="pill pill-dark-warn">No price invented</span>
        </div>
        ${matchedHtml}
        <div class="rec-not-found" data-testid="no-price-found">
          <p>${escHtml(msg)}</p>
          ${/[\u0600-\u06FF]/.test(query) ? `<p dir="rtl" lang="ar" class="rec-ar-note">لا يوجد سعر موثّق لـ "${escHtml(query)}" — لم يتم اختراع أي سعر.</p>` : ''}
          <p class="small-muted">GVH snapshot date: ${escHtml(state.seedMeta?.snapshotDate || '2026-12-25')} · 500 grocery/drugstore products. No link-only result cards are shown.</p>
          ${alternativesHtml}
          ${renderFallbackStoreLinks(query, plan)}
        </div>`;
      card.querySelectorAll('[data-open-alt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prod = state.products.find((p) => p.id === btn.dataset.openAlt);
          if (!prod) return;
          openProductDetail(prod, `GVH Árfigyelő · ${state.seedMeta?.snapshotDate || '2026-12-25'}`);
          document.getElementById('product-detail-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
      return;
    }
    card.dataset.noPrice = 'false';
    const rec = computeRecommendation(matches, plan);
    const best = rec.best;
    const top = rec.topProduct;
    const labels = getProductLabels(top);
    const outlier = getOutlierInfo(top);
    const size = parseSize(top.name, top.pkg, top.unit);
    const storeCount = Object.keys(top.stores || {}).length;
    const bestKind = best.kind === 'online' ? 'Online estimate' : 'In-store shelf price';
    card.innerHTML = `
      <div class="rec-head">
        <div>
          <div class="rec-eyebrow">Shelf Price Recommendation <span class="rec-ar" dir="rtl" lang="ar">التوصية: سعر الرف</span></div>
          <div class="rec-best-label">${escHtml(bestKind)}</div>
          <div class="rec-total mono" data-testid="rec-total">${fmtHuf(best.total)}</div>
        </div>
        <div class="rec-store-block">
          <div class="rec-store" data-testid="rec-store"><span class="store-dot" style="background:${storeColor(best.store)}"></span>${escHtml(best.store)}</div>
          <div class="rec-delivery" data-testid="rec-delivery">${escHtml(best.deliveryLabel)}</div>
          <div class="rec-source" data-testid="rec-source">${escHtml(best.source)} · ${escHtml(best.sourceDate)}</div>
        </div>
      </div>
      ${matchedHtml}
      ${state.currentNumericRelaxed ? `<div class="notice notice-warn" data-testid="numeric-relaxed" style="margin:0 0 8px;">No exact match for the numeric filter in this 500-product GVH snapshot — showing the named product matches instead. No price invented.</div>` : ''}
      <div class="rec-math mono" data-testid="rec-math">${escHtml(best.mathBreakdown)}</div>
      <div class="rec-product">
        <div class="rec-product-name">${escHtml(top.name)}</div>
        ${renderProductLabels(top)}
        <div class="small-muted">EAN ${escHtml(top.ean || '—')} · Size ${escHtml(size.display)} · ${storeCount} store${storeCount === 1 ? '' : 's'} in snapshot · ${escHtml(top.cat || '')}</div>
        ${outlier.isOutlier ? `<div class="notice notice-danger" style="margin:8px 0 0;"><strong>⚠ Extreme GVH snapshot outlier — verify on shelf:</strong> +${outlier.spreadPct}% spread; the cause and current availability are unverified.</div>` : ''}
      </div>
      <div class="rec-note small-muted">Lowest dated shelf price for the closest matching product. Other matching products are listed below; package sizes may differ. Online estimates are separate and are not compared with shelf prices. Current price and availability require checking with the store.</div>`;
  }
  function renderStoreResults(plan, matches) {
    const section = document.getElementById('store-results-section');
    if (!section) return;
    section.style.display = 'block';
    if (!matches || !matches.length) {
      section.style.display = 'none';
      section.innerHTML = '';
      return;
    }
    const blocks = matches.map((p) => {
      const merged = getMergedPrices(p);
      const entries = Object.entries(merged).filter(([, info]) => Number.isFinite(Number(info.price)) && Number(info.price) > 0).sort((a, b) => a[1].price - b[1].price);
      if (!entries.length) return '';
      const best = entries[0];
      const unit = getUnitForPrice(p, best[1].price);
      const rows = entries.map(([store, info], idx) => {
        const unitDisp = getUnitForPrice(p, info.price) || '—';
        const isUser = info.source === 'user';
        const date = info.date || state.seedMeta?.snapshotDate || '2026-12-25';
        return `<tr class="${idx === 0 ? 'cheapest-row' : ''}">
          <td><div class="store-name"><span class="store-dot" style="background:${storeColor(store)}"></span>${escHtml(store)}${idx === 0 ? ' <span class="pill pill-dark-live">CHEAPEST</span>' : ''}</div></td>
          <td class="mono"><strong>${fmtHuf(info.price)}</strong></td>
          <td class="mono">${escHtml(unitDisp)}</td>
          <td class="mono">${escHtml(date)}</td>
          <td><span class="pill ${isUser ? 'pill-dark-user' : 'pill-dark-snap'}">${isUser ? 'User log' : 'GVH Árfigyelő'}</span></td>
        </tr>`;
      }).join('');
      return `<article class="store-product-block" data-prod-id="${escHtml(p.id)}" data-testid="store-product">
        <div class="sp-head">
          <div>
            <h3 class="sp-name">${escHtml(p.name)}</h3>
            ${renderProductLabels(p)}
            <div class="small-muted">EAN ${escHtml(p.ean || '—')} · ${entries.length} store${entries.length === 1 ? '' : 's'} found · ${escHtml(p.cat || '')}</div>
          </div>
          <div class="sp-best"><span class="small-muted">Lowest shelf price</span><strong class="mono">${fmtHuf(best[1].price)}</strong><span class="small-muted mono">${escHtml(unit || '')}</span></div>
        </div>
        <div class="table-wrap">
          <table class="store-table store-price-table">
            <thead><tr><th>Store</th><th>Price (HUF)</th><th>Unit Price</th><th>Date</th><th>Source</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="sp-actions"><button type="button" class="btn btn-sm" data-open-prod="${escHtml(p.id)}">Full details / log price</button><span class="small-muted">All store rows are expanded by default — no store hidden.</span></div>
      </article>`;
    }).filter(Boolean).join('');
    section.innerHTML = `
      <div class="card-title"><span>Every Store Price <span class="section-ar" dir="rtl" lang="ar">كل أسعار المتاجر</span></span><span class="pill pill-dark-snap">GVH Snapshot ${escHtml(state.seedMeta?.snapshotDate || '2026-12-25')}</span></div>
      <p class="small-muted" style="margin-top:0;">Snapshot or user-entered shelf prices for each matching product. Cheapest store per product is highlighted. Prices and availability may have changed.</p>
      <div class="store-results-list">${blocks}</div>`;
    section.querySelectorAll('[data-open-prod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = state.products.find((p) => p.id === btn.dataset.openProd);
        if (prod) openProductDetail(prod, `GVH Árfigyelő · ${state.seedMeta?.snapshotDate || '2026-12-25'}`);
      });
    });
  }
  function updateOnlineRowMath(row) {
    const preset = LANDED_PRESETS[row.dataset.preset] || {};
    const read = (sel, fallback) => {
      const el = row.querySelector(sel);
      const n = Number(el?.value);
      return Number.isFinite(n) ? n : fallback;
    };
    const o = computeOnlineFromValues({
      presetKey: row.dataset.preset,
      store: preset.storeName || row.dataset.preset,
      item: read('.ob-item', 0),
      taxPct: read('.ob-tax', preset.taxPct || 0),
      shipping: read('.ob-ship', preset.shipping || 0),
      minOrder: read('.ob-min', preset.minOrder || 0),
      daysMin: read('.ob-dmin', preset.daysMin || 0),
      daysMax: read('.ob-dmax', preset.daysMax || 0),
      freeShipThreshold: !!preset.freeShipThreshold
    });
    const math = row.querySelector('.ob-math');
    if (math) {
      math.textContent = o.item > 0
        ? `User-entered estimate: Item ${fmtHuf(o.item)} + Shipping ${fmtHuf(o.shipping)} + Tax ${fmtHuf(o.taxAmount)} + Min-order gap ${fmtHuf(o.minGap)} = ${fmtHuf(o.total)}. Verify at checkout.`
        : 'Enter a real online item price to calculate an estimate. No online offer has been found.';
    }
    return o;
  }
  function renderOnlineBreakdown(plan, matches) {
    const section = document.getElementById('online-breakdown-section');
    if (!section) return;
    if (!matches || !matches.length) {
      section.style.display = 'none';
      section.innerHTML = '';
      return;
    }
    section.style.display = 'block';
    section.innerHTML = `
      <div class="card-title"><span>Online Landed Breakdown <span class="section-ar" dir="rtl" lang="ar">تفصيل السعر الإلكتروني</span></span><span class="pill pill-dark-mock">Editable Rule Estimates</span></div>
      <p class="small-muted" style="margin-top:0;">No online seller prices have been found. Enter a price yourself to estimate product + tax + shipping + minimum-order gap. Shipping, thresholds and delivery values below are unverified editable assumptions, not seller quotes; verify all terms at checkout. These estimates are separate from the shelf-price recommendation.</p>
      <div class="ob-list" data-testid="online-breakdown">
        ${Object.entries(LANDED_PRESETS).map(([key, preset]) => {
          const o = computeOnlineFromValues(getOnlineRowDefaults(key, 0));
          return `<div class="ob-row" data-preset="${escHtml(key)}">
            <div class="ob-head"><strong>${escHtml(preset.storeName)}</strong><span class="pill pill-dark-mock">Editable Rule Estimate</span></div>
            <div class="ob-inputs">
              <label>Product HUF<input type="number" class="ob-item" min="0" value="" placeholder="Enter price" /></label>
              <label>Tax %<input type="number" class="ob-tax" min="0" step="0.1" value="${o.taxPct}" /></label>
              <label>Shipping HUF<input type="number" class="ob-ship" min="0" value="${o.shippingRaw}" /></label>
              <label>Min order HUF<input type="number" class="ob-min" min="0" value="${o.minOrder}" /></label>
              <label>Days min<input type="number" class="ob-dmin" min="0" value="${o.daysMin}" /></label>
              <label>Days max<input type="number" class="ob-dmax" min="0" value="${o.daysMax}" /></label>
            </div>
            <div class="ob-math mono">Enter a real online item price to calculate an estimate. No online offer has been found.</div>
            <div class="small-muted ob-meta">Assumed delivery: ${o.daysMin}–${o.daysMax} days; unverified · <a href="${escHtml(preset.termsUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(preset.termsLabel)} ↗</a> · ${escHtml(preset.taxNote)}</div>
          </div>`;
        }).join('')}
      </div>
      <div class="small-muted" style="margin-top:8px;">Min-order gap applies only to true minimum-order presets (Temu, HU grocery); Amazon.de uses a free-shipping threshold instead. All presets stay visible; nothing is hidden behind a verdict.</div>`;
    section.querySelectorAll('.ob-row input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const row = inp.closest('.ob-row');
        if (row) updateOnlineRowMath(row);
        renderRecommendationCard(state.currentPlan, state.currentMatches);
      });
    });
  }
  function renderCatalog() {
    const q = state.currentQuery.trim();
    const totalOutliers = state.products.filter((p) => getOutlierInfo(p).isOutlier).length;
    const qNote = document.getElementById('outlier-quarantine-note');
    if (qNote) {
      qNote.innerHTML = `<strong>${totalOutliers} extreme GVH snapshot price outliers</strong> (&gt;200% spread or &lt;30% of median) are excluded from Top Spreads and marked with a shelf-verification warning when searched. Their cause and current availability are unverified.`;
    }
    const wrap = document.getElementById('catalog-results');
    const heading = document.getElementById('catalog-heading');
    if (!wrap || !heading) return;
    if (q) {
      heading.textContent = `GVH Árfigyelő Matches for "${q}"`;
      wrap.innerHTML = '';
      return;
    }
    let list = state.products;
    if (state.selectedCategory !== 'All') list = list.filter((p) => p.cat === state.selectedCategory);
    list = list.filter((p) => !getOutlierInfo(p).isOutlier).sort((a, b) => getSpreadPct(b) - getSpreadPct(a));
    heading.textContent = 'Largest Tracked GVH Snapshot Price Spreads (GVH Árfigyelő · 2026-12-25)';
    if (!list.length) {
      wrap.innerHTML = `<div class="empty-state">No products in this category.</div>`;
      return;
    }
    wrap.innerHTML = list.slice(0, 24).map((p) => {
      const entries = Object.entries(p.stores || {}).sort((a, b) => a[1].p - b[1].p);
      const best = entries[0];
      const worst = entries[entries.length - 1];
      const spread = getSpreadPct(p);
      const outlier = getOutlierInfo(p);
      const cardSize = parseSize(p.name, p.pkg, p.unit);
      const cardUnit = best ? calcUnitPrice(best[1].p, cardSize.baseQty, cardSize.baseUnit) : null;
      const unitStr = cardUnit ? `${fmtHuf(cardUnit.perUnit)}/${cardUnit.baseUnit}` : '';
      return `<article class="prod-item" data-prod-id="${escHtml(p.id)}">
        <div>
          <div class="prod-name">${escHtml(p.name)}</div>
          ${renderProductLabels(p)}
          <div class="prod-meta" style="margin-top:4px;">
            <span>${escHtml(p.sub || p.cat)}</span>
            ${p.ean ? `<span class="mono">EAN ${escHtml(p.ean)}</span>` : ''}
            ${outlier.isOutlier ? `<span class="pill pill-dark-warn">⚠ Extreme GVH feed outlier — verify on shelf</span>` : ''}
          </div>
        </div>
        <div>
          <div class="prod-meta" style="margin-bottom:6px;">
            ${entries.map(([st, info], idx) => `<span class="pill ${idx === 0 ? 'pill-dark-live' : 'pill-dark-snap'}">${escHtml(st)}: ${fmtHuf(info.p)}</span>`).join('')}
          </div>
          <div class="prod-price-row">
            <div><span class="price-big mono">${best ? fmtHuf(best[1].p) : '—'}</span> <span class="small-muted mono">${unitStr ? `(${unitStr})` : ''}</span></div>
            ${spread > 0 ? `<span class="price-spread mono">+${spread}% spread (${escHtml(worst[0])})</span>` : `<span class="small-muted">1 chain in snapshot</span>`}
          </div>
        </div>
      </article>`;
    }).join('');
    wrap.querySelectorAll('.prod-item').forEach((el) => {
      el.addEventListener('click', () => {
        const prod = state.products.find((p) => p.id === el.dataset.prodId);
        if (prod) openProductDetail(prod, `GVH Árfigyelő · ${state.seedMeta?.snapshotDate || '2026-12-25'}`);
      });
    });
  }
  function renderSearchExperience(plan) {
    const query = state.currentQuery.trim();
    const dash = document.getElementById('dashboard-wrap');
    const rec = document.getElementById('recommendation-card');
    const stores = document.getElementById('store-results-section');
    const online = document.getElementById('online-breakdown-section');
    const sources = document.getElementById('sources-limits-section');
    const detail = document.getElementById('product-detail-card');
    if (!query) {
      if (dash) dash.style.display = 'block';
      if (rec) { rec.style.display = 'none'; rec.innerHTML = ''; }
      if (stores) { stores.style.display = 'none'; stores.innerHTML = ''; }
      if (online) { online.style.display = 'none'; online.innerHTML = ''; }
      if (sources) sources.style.display = 'none';
      if (detail) detail.style.display = 'none';
      state.currentPlan = null;
      state.currentMatches = [];
      state.currentNumericRelaxed = false;
      renderCatalog();
      return;
    }
    if (dash) dash.style.display = 'none';
    if (detail) detail.style.display = 'none';
    const sortMatches = (list) => list.sort((a, b) => {
        const relevance = (p) => {
          const subTokens = normText(p.sub || '').split(' ').filter(Boolean);
          const nameTokens = normText(p.name || '').split(' ').filter(Boolean);
          let score = 0;
          for (const g of plan.groups) {
            if (groupMatchesTokens(g, subTokens)) score += 2;
            else if (groupMatchesTokens(g, nameTokens)) score += 1;
          }
          return score;
        };
        const ra = relevance(a);
        const rb = relevance(b);
        if (ra !== rb) return rb - ra;
        const pa = getLowestPrice(a);
        const pb = getLowestPrice(b);
        if (pa !== pb) return pa - pb;
        return getLowestUnitPrice(a) - getLowestUnitPrice(b);
      });
    let matches = state.products.filter((p) => productMatchesPlan(p, plan));
    // These generic words also occur in brands or as ingredients of other products.
    // Prefer the source's product subtype when it contains direct matches; e.g.
    // "Magic Milk" yogurt is not milk, and chicken baby food is not raw chicken.
    if (plan.groups.length === 1 && ['milk', 'chicken', 'rice'].includes(plan.groups[0].entryId)) {
      const direct = matches.filter((p) => groupMatchesTokens(plan.groups[0], normText(p.sub || '').split(' ').filter(Boolean)));
      if (direct.length) matches = direct;
    }
    matches = sortMatches(matches);
    state.currentPlan = plan;
    state.currentMatches = matches;
    state.currentNumericRelaxed = false;
    renderRecommendationCard(plan, matches);
    renderStoreResults(plan, matches);
    if (matches.length) {
      renderOnlineBreakdown(plan, matches);
      renderRecommendationCard(plan, matches);
    } else if (online) {
      online.style.display = 'none';
      online.innerHTML = '';
    }
    if (sources) sources.style.display = 'block';
  }
  async function runUnifiedSearch(query, triggerLiveApi) {
    const q = (query || '').toString().trim();
    state.currentQuery = q;
    if (state.selectedCategory !== 'All') {
      state.selectedCategory = 'All';
      renderCategoryChips();
    }
    if (!q) { renderSearchExperience(buildSearchPlan('')); return; }
    if (/^\d{8,14}$/.test(q.replace(/\s+/g, ''))) {
      await lookupBarcode(q.replace(/\s+/g, ''));
      return;
    }
    if (/^https?:\/\//i.test(q)) {
      await parseStoreLink(q);
      return;
    }
    renderSearchExperience(buildSearchPlan(q));
  }

  function renderWebSearchStrip(query) {
    const card = document.getElementById('web-search-card');
    card.style.display = 'block';
    document.getElementById('ws-query-label').textContent = `"${query}"`;
    const all = [...ALL_STORES, EXTRA_STORES['GVH Árfigyelő'], EXTRA_STORES.Penny];
    document.getElementById('ws-links-container').innerHTML = all.map((st) => `
      <a class="link-chip" href="${escHtml(st.url(query))}" title="${escHtml(st.note || `Search ${st.name} live`)}" target="_blank" rel="noopener noreferrer">
        <span class="store-dot" style="background:${st.color}"></span>${escHtml(st.name)} ↗
      </a>
    `).join('');
  }

  async function searchOpenFoodFactsLive(query) {
    const seq = ++state.offSearchSeq;
    const card = document.getElementById('off-results-card');
    const listEl = document.getElementById('off-results-list');
    card.style.display = 'block';
    listEl.innerHTML = `<div class="small-muted">Querying live Open Food Facts API for "${escHtml(query)}"...</div>`;

    try {
      const url = `https://search.openfoodfacts.org/search?q=${enc(query)}&page_size=6&fields=code,product_name,brands,quantity,image_front_small_url,categories_tags`;
      const res = await fetchWithTimeout(url, 8000);
      if (seq !== state.offSearchSeq) return;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (seq !== state.offSearchSeq) return;
      const hits = (data.hits || []).filter((h) => h.product_name || h.code);
      if (!hits.length) {
        listEl.innerHTML = `<div class="small-muted">No live Open Food Facts hits for "${escHtml(query)}". Use the 11-store live search strip above for electronics, non-food, or Hungarian-specific items.</div>`;
        return;
      }

      listEl.innerHTML = hits.map((h, i) => {
        const brand = Array.isArray(h.brands) ? h.brands.map((b) => b.replace(/^xx:/, '')).join(', ') : (h.brands || '');
        const qty = h.quantity || '';
        const name = h.product_name || `Product ${h.code}`;
        const gvhMatch = state.products.find((p) => p.ean && p.ean === String(h.code));
        return `
          <article class="prod-item" data-off-idx="${i}">
            <div style="display:flex;gap:10px;align-items:flex-start;">
              ${h.image_front_small_url ? `<img src="${escHtml(h.image_front_small_url)}" alt="" style="width:46px;height:46px;object-fit:contain;border-radius:8px;border:1px solid var(--border);background:#fff;flex-shrink:0;" />` : ''}
              <div>
                <div class="prod-name">${escHtml(name)}</div>
                <div class="prod-meta">
                  ${brand ? `<span>${escHtml(brand)}</span>` : ''}
                  ${qty ? `<span>${escHtml(qty)}</span>` : ''}
                  <span class="mono">EAN ${escHtml(h.code)}</span>
                </div>
              </div>
            </div>
            <div class="prod-price-row">
              <span class="pill ${gvhMatch ? 'pill-dark-snap' : 'pill-dark-live'}">${gvhMatch ? 'Matched GVH · 2026-12-25' : 'Live OFF Metadata (No Fake Price)'}</span>
              <span class="small-muted">Compare →</span>
            </div>
          </article>
        `;
      }).join('');

      listEl.querySelectorAll('[data-off-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          const h = hits[Number(el.dataset.offIdx)];
          const gvhMatch = state.products.find((p) => p.ean && p.ean === String(h.code));
          const brand = Array.isArray(h.brands) ? h.brands.map((b) => b.replace(/^xx:/, '')).join(', ') : (h.brands || '');
          const prod = gvhMatch ? {
            ...gvhMatch,
            image: h.image_front_small_url || '',
            brand: brand || ''
          } : {
            id: `off-${h.code}`,
            ean: String(h.code || ''),
            name: `${brand ? brand + ' ' : ''}${h.product_name || h.code}${h.quantity ? ' ' + h.quantity : ''}`.trim(),
            brand,
            cat: 'Open Food Facts (Live)',
            sub: 'Live Barcode/Catalog Match',
            unit: '',
            pkg: h.quantity || '',
            image: h.image_front_small_url || '',
            stores: {}
          };
          openProductDetail(prod, gvhMatch ? 'Live OFF + GVH Árfigyelő · 2026-12-25' : 'Live Open Food Facts API');
        });
      });
    } catch (err) {
      if (seq !== state.offSearchSeq) return;
      listEl.innerHTML = `<div class="notice notice-warn">Live Open Food Facts request failed (${escHtml(err.message)}). Local GVH snapshot and direct store search links still work.</div>`;
    }
  }

  // Barcode Lookup (GVH Snapshot -> Live OFF v2 -> Live Open Beauty Facts v2)
  async function lookupBarcode(rawCode) {
    const code = String(rawCode || '').trim().replace(/[\s-]/g, '');
    const status = document.getElementById('barcode-status');
    if (!/^\d{8,14}$/.test(code)) {
      status.textContent = 'Please enter a valid 8–14 digit EAN/UPC barcode (digits only).';
      return;
    }

    const seq = ++state.barcodeSeq;
    const gvhMatch = state.products.find((p) => p.ean === code || p.id === code);
    if (gvhMatch) {
      status.innerHTML = `<strong>Found:</strong> ${escHtml(gvhMatch.name)} (GVH Árfigyelő · 2026-12-25).`;
      switchTab('sniper');
      document.getElementById('main-search-input').value = gvhMatch.name;
      state.currentQuery = gvhMatch.name;
      renderSearchExperience(buildSearchPlan(gvhMatch.name));
      return;
    }

    status.textContent = `EAN ${code} not in the local GVH Árfigyelő snapshot — checking live Open Food Facts / Open Beauty Facts...`;

    let liveProd = null;
    let liveSource = '';
    const liveSources = [
      ['Live Open Food Facts API', 'https://world.openfoodfacts.org/api/v2/product/'],
      ['Live Open Beauty Facts API', 'https://world.openbeautyfacts.org/api/v2/product/']
    ];
    const liveHit = await new Promise((resolve) => {
      let pending = liveSources.length;
      let settled = false;
      liveSources.forEach(async ([label, base]) => {
        try {
          const res = await fetchWithTimeout(`${base}${code}.json?fields=code,product_name,product_name_hu,brands,quantity,image_front_small_url,categories`, 4500);
          if (res.ok) {
            const data = await res.json();
            if (data.status === 1 && data.product) {
              if (!settled) { settled = true; resolve({ label, product: data.product }); }
              return;
            }
          }
        } catch {}
        pending -= 1;
        if (pending === 0 && !settled) { settled = true; resolve(null); }
      });
    });
    if (seq !== state.barcodeSeq) return;
    if (liveHit) { liveProd = liveHit.product; liveSource = liveHit.label; }

    if (liveProd) {
      const pname = liveProd.product_name_hu || liveProd.product_name || `Barcode ${code}`;
      const brand = liveProd?.brands || '';
      const qty = liveProd?.quantity || '';
      const prod = {
        id: `ean-${code}`,
        ean: code,
        name: `${brand && !pname.toLowerCase().includes(brand.toLowerCase()) ? brand + ' ' : ''}${pname}${qty && !pname.includes(qty) ? ' ' + qty : ''}`.trim(),
        brand,
        cat: liveSource,
        sub: liveProd?.categories?.split(',')[0] || 'EAN Barcode Product',
        unit: '',
        pkg: qty,
        image: liveProd?.image_front_small_url || '',
        stores: {}
      };
      const badge = liveSource;
      status.innerHTML = `<strong>Found:</strong> ${escHtml(prod.name)} (${escHtml(badge)}).`;
      switchTab('sniper');
      openProductDetail(prod, badge);
    } else {
      status.innerHTML = `EAN <strong class="mono">${escHtml(code)}</strong> not in GVH snapshot or Open Food/Beauty Facts. Opened direct search links across Hungarian channels below. Native UPC lookup is not yet integrated in the frontend.`;
      switchTab('sniper');
      openProductDetail({
        id: `ean-${code}`,
        ean: code,
        name: `Barcode ${code}`,
        cat: 'Unlisted EAN',
        sub: 'Use live store search links below',
        stores: {}
      }, 'Direct Barcode Query');
    }
  }

  // Camera Barcode Scanner
  async function startCameraScan() {
    state.barcodeSeq += 1;
    const readerEl = document.getElementById('qr-reader');
    const status = document.getElementById('barcode-status');
    const stopBtn = document.getElementById('btn-camera-stop');
    readerEl.style.display = 'block';
    stopBtn.style.display = 'inline-flex';
    status.textContent = 'Starting rear camera barcode scanner...';

    if (typeof Html5Qrcode === 'undefined') {
      readerEl.style.display = 'none';
      stopBtn.style.display = 'none';
      status.textContent = 'Camera scanner library unavailable offline. Type or paste EAN above.';
      return;
    }
    try {
      state.qrScanner = new Html5Qrcode('qr-reader');
      await state.qrScanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 130 } },
        (decodedText) => {
          document.getElementById('barcode-manual-input').value = decodedText;
          stopCameraScan();
          lookupBarcode(decodedText);
        },
        () => {}
      );
      status.textContent = 'Camera live — point at an EAN-13 / EAN-8 / UPC barcode.';
    } catch (err) {
      try { state.qrScanner?.clear?.(); } catch {}
      state.qrScanner = null;
      status.textContent = `Camera permission/device unavailable (${err.message || err}). Manual EAN entry works instantly.`;
      readerEl.style.display = 'none';
      stopBtn.style.display = 'none';
    }
  }

  function stopCameraScan() {
    const scanner = state.qrScanner;
    state.qrScanner = null;
    if (scanner) {
      try {
        const p = scanner.stop();
        if (p && typeof p.then === 'function') {
          p.then(() => { try { scanner.clear(); } catch {} }).catch(() => {});
        } else {
          try { scanner.clear(); } catch {}
        }
      } catch {}
    }
    const readerEl = document.getElementById('qr-reader');
    if (readerEl) readerEl.style.display = 'none';
    const stopBtn = document.getElementById('btn-camera-stop');
    if (stopBtn) stopBtn.style.display = 'none';
  }

  // Paste / Share Link Parser
  async function parseStoreLink(rawUrl) {
    const out = document.getElementById('link-parse-result');
    if (!rawUrl) { out.textContent = 'Paste a product URL first.'; return; }
    let url;
    try { url = new URL(rawUrl); } catch {
      out.innerHTML = '<span style="color:var(--red)">Invalid URL. Include https://...</span>';
      return;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      out.innerHTML = '<span style="color:var(--red)">Only http:// or https:// product links are supported.</span>';
      return;
    }

    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const pathParts = url.pathname.split('/').filter(Boolean);
    const hostIs = (domain) => host === domain || host.endsWith(`.${domain}`);
    let retailer = host;
    let suggestedPreset = 'emag';
    if (hostIs('temu.com')) { retailer = 'Temu'; suggestedPreset = 'temu'; }
    else if (/(^|\.)amazon\.(de|com|co\.uk|fr|it|es|nl|pl|se|ca|com\.au|co\.jp)$/i.test(host)) { retailer = 'Amazon'; suggestedPreset = 'amazon'; }
    else if (hostIs('emag.hu')) { retailer = 'eMAG'; suggestedPreset = 'emag'; }
    else if (hostIs('alza.hu')) { retailer = 'Alza'; suggestedPreset = 'alza'; }
    else if (hostIs('arukereso.hu')) retailer = 'Árukereső';
    else if (hostIs('tesco.hu')) { retailer = 'Tesco'; suggestedPreset = 'hu_grocery'; }
    else if (hostIs('dm.hu')) retailer = 'dm';
    else if (hostIs('rossmann.hu')) retailer = 'Rossmann';
    else if (hostIs('auchan.hu')) { retailer = 'Auchan'; suggestedPreset = 'hu_grocery'; }
    else if (hostIs('spar.hu')) { retailer = 'Spar'; suggestedPreset = 'hu_grocery'; }

    let slugCandidates;
    try {
      slugCandidates = pathParts
        .filter((seg) => !/^(hu|en|de|dp|gp|product|pd|p|shop|groceries|p-id|search)$/i.test(seg) && !/^[A-Z0-9]{10}$/.test(seg))
        .map((seg) => decodeURIComponent(seg).replace(/\.(html|htm|php)$/i, '').replace(/-(d|g|p)\d+$/i, ''))
        .sort((a, b) => b.length - a.length);
    } catch {
      out.textContent = 'Invalid URL: malformed percent-encoding in the path.';
      return;
    }

    const asinMatch = url.pathname.match(/\/dp\/([A-Z0-9]{10})/i);
    const hasProductHint = slugCandidates.length > 0 || url.searchParams.has('q') || url.searchParams.has('st') || !!asinMatch;
    if (!hasProductHint) {
      out.innerHTML = '<div class="notice notice-warn" style="margin-top:8px;margin-bottom:0;"><strong>No product keywords found in this link.</strong> Paste a product page URL (Temu, Amazon, eMAG, Alza, Árukereső, Tesco, dm, Rossmann, Auchan, Spar) or type the product name in the search bar.</div>';
      return;
    }

    const rawTitle = (slugCandidates[0] || url.searchParams.get('q') || url.searchParams.get('st') || retailer)
      .replace(/[-_+]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const sizeInfo = parseSize(rawTitle);
    const cleanTitle = rawTitle.replace(/\b\w/g, (c) => c.toUpperCase());

    out.innerHTML = `
      <div class="notice notice-ok" style="margin-top:8px;margin-bottom:0;">
        <strong>Parsed from ${escHtml(retailer)}:</strong> "${escHtml(cleanTitle)}"
        ${asinMatch ? `· ASIN <span class="mono">${escHtml(asinMatch[1])}</span>` : ''}
        · Detected Size: <strong>${escHtml(sizeInfo.display)}</strong>. Comparing across Hungarian stores below!
      </div>
    `;

    document.getElementById('main-search-input').value = rawTitle;
    state.currentQuery = rawTitle;
    switchTab('sniper');

    // A loose keyword match can silently attach another product's price. Only
    // auto-match an exact, unique normalized product name; otherwise leave it unpriced.
    const exactMatches = state.products.filter((p) => normText(p.name) === normText(rawTitle));
    const gvhBest = exactMatches.length === 1 ? exactMatches[0] : null;

    const prod = gvhBest ? { ...gvhBest } : {
      id: makeLocalId('link'),
      ean: '',
      name: cleanTitle,
      cat: `Shared from ${retailer}`,
      sub: `Link Parsed · Size ${sizeInfo.display}`,
      pkg: sizeInfo.display,
      stores: {}
    };
    openProductDetail(prod, gvhBest ? `Link Parsed (${retailer}) + GVH Árfigyelő · 2026-12-25` : `Link Parsed (${retailer}) — Live Links Ready`, suggestedPreset);
  }

  // Product Detail Deep View
  function openProductDetail(prod, sourceBadge, defaultOnlinePreset = 'emag') {
    state.currentProduct = prod;
    const card = document.getElementById('product-detail-card');
    card.style.display = 'block';

    const size = parseSize(prod.name, prod.pkg, prod.unit);
    const merged = getMergedPrices(prod);
    const pricedEntries = Object.entries(merged).sort((a, b) => a[1].price - b[1].price);
    const cheapest = pricedEntries[0];
    const defaultShelfPrice = cheapest ? cheapest[1].price : '';
    const verdict = computeVerdict(defaultShelfPrice, prod);
    const outlier = getOutlierInfo(prod);
    const existingAlert = state.alerts.find((a) => a.productId === prod.id);
    const cleanQuery = prod.name.replace(/[^\p{L}\p{N}\s.,%-]/gu, ' ').replace(/\s+/g, ' ').trim();

    const storeList = [...ALL_STORES];
    for (const extraName of Object.keys(merged)) {
      if (!storeList.some((s) => s.name === extraName) && EXTRA_STORES[extraName]) {
        storeList.push(EXTRA_STORES[extraName]);
      }
    }

    storeList.sort((a, b) => {
      const pa = merged[a.name]?.price ?? Infinity;
      const pb = merged[b.name]?.price ?? Infinity;
      return pa - pb;
    });

    const tableRows = storeList.map((st, idx) => {
      const info = merged[st.name];
      const isCheapest = info && cheapest && info.price === cheapest[1].price && idx === 0;
      let unitDisp = '—';
      if (info) {
        if (info.unitPrice) {
          unitDisp = `${fmtHuf(info.unitPrice)}/${prod.unit || size.baseUnit}`;
        } else {
          const u = calcUnitPrice(info.price, size.baseQty, size.baseUnit);
          unitDisp = u ? `${fmtHuf(u.perUnit)}/${u.baseUnit}` : '—';
        }
      }
      const badge = info
        ? (info.source === 'user'
          ? `<span class="pill pill-dark-user">User Logged (${escHtml(info.date)})</span>`
          : `<span class="pill pill-dark-snap">GVH Árfigyelő · ${escHtml(info.date)}${info.promo ? ' · Akció' : ''}</span>`)
        : `<span class="small-muted">Check live store</span>`;

      return `
        <tr class="${isCheapest ? 'cheapest-row' : ''}">
          <td>
            <div class="store-name">
              <span class="store-dot" style="background:${st.color}"></span>
              ${escHtml(st.name)}
              ${isCheapest ? '<span class="pill pill-dark-live">CHEAPEST</span>' : ''}
            </div>
          </td>
          <td class="mono" style="font-weight:800;">${info ? fmtHuf(info.price) : '<span class="small-muted">Check live</span>'}</td>
          <td class="mono small-muted">${unitDisp}</td>
          <td>${badge}</td>
          <td style="text-align:right;">
            <a class="btn btn-sm" href="${escHtml(st.url(cleanQuery))}" target="_blank" rel="noopener noreferrer">Open ↗</a>
          </td>
        </tr>
      `;
    }).join('');

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
        <div style="display:flex;gap:12px;align-items:flex-start;">
          ${prod.image ? `<img src="${escHtml(prod.image)}" alt="" style="width:62px;height:62px;object-fit:contain;border-radius:10px;border:1px solid var(--border);background:#fff;" />` : ''}
          <div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
              <span class="pill pill-dark-snap">${escHtml(sourceBadge)}</span>
              ${prod.ean ? `<span class="pill pill-dark-live mono">EAN ${escHtml(prod.ean)}</span>` : ''}
              <span class="pill pill-dark-user">Size: ${escHtml(size.display)}</span>
            </div>
            <h2 style="margin:0;font-size:1.15rem;line-height:1.25;">${escHtml(prod.name)}</h2>
            ${renderProductLabels(prod)}
            <div class="small-muted" style="margin-top:2px;">${escHtml(prod.cat || '')}${prod.sub ? ' · ' + escHtml(prod.sub) : ''} · VAT/ÁFA included (5% / 18% / 27% by HU category — no checkout tax added)</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-basket">+ Add to Basket</button>
          <button type="button" class="btn btn-sm" id="btn-close-detail">Close</button>
        </div>
      </div>

      ${outlier.isOutlier ? `<div class="notice notice-danger"><strong>⚠ Extreme GVH snapshot outlier — verify on shelf:</strong> The 2026-12-25 snapshot shows a +${outlier.spreadPct}% spread (lowest price is ${Math.round(outlier.ratioToMed * 100)}% of median). The cause and current availability are unverified; check in-store before making a special trip.</div>` : ''}

      <!-- Interactive Shelf Price Verdict & Unit Calculator -->
      <div style="background:#f8fafc;border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;">
        <div style="font-weight:800;font-size:0.86rem;margin-bottom:8px;">Check Shelf Price → Instant Unit Cost (Ft/kg, Ft/L, Ft/db) &amp; BUY / WAIT / RIPOFF Verdict</div>
        <div class="input-row">
          <div class="field">
            <label>Shelf Price You See (HUF)</label>
            <input id="detail-shelf-price" type="number" min="1" value="${defaultShelfPrice}" placeholder="Enter HUF..." />
          </div>
          <div class="field">
            <label>Weight / Volume</label>
            <input id="detail-shelf-qty" type="number" step="any" min="0.001" value="${size.baseQty ?? ''}" placeholder="Enter quantity" />
          </div>
          <div class="field">
            <label>Unit</label>
            <select id="detail-shelf-unit">
              <option value="kg" ${size.baseUnit === 'kg' ? 'selected' : ''}>kg</option>
              <option value="g">g</option>
              <option value="l" ${size.baseUnit === 'l' ? 'selected' : ''}>L</option>
              <option value="ml">ml</option>
              <option value="db" ${size.baseUnit === 'db' ? 'selected' : ''}>db</option>
            </select>
          </div>
          <div class="field" style="justify-content:flex-end;">
            <label>Calculated Unit Price</label>
            <div id="detail-unit-out" class="mono" style="height:38px;display:flex;align-items:center;font-weight:900;font-size:1rem;color:var(--navy);">—</div>
          </div>
        </div>
        <div id="detail-verdict-box" class="verdict-box ${verdict.cls}">
          <span class="verdict-tag">${escHtml(verdict.label)}</span>
          <div style="flex:1;font-size:0.84rem;line-height:1.35;">${escHtml(verdict.reason)}</div>
        </div>
      </div>

      <!-- Separate Channel Verdicts: Local Shelf vs. Online Landed Cost -->
      <div style="background:#f8fafc;border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="font-size:0.88rem;">Separate Channel Verdicts: Local Shelf vs. Online Landed Cost</strong>
          <span class="pill pill-dark-mock">Editable Estimates — Verify at Checkout</span>
        </div>
        <div id="detail-landed-mount"></div>
      </div>

      <!-- 11-Store Comparison Table -->
      <div style="overflow-x:auto;">
        <table class="store-table">
          <thead>
            <tr>
              <th>Hungary Store / Portal</th>
              <th>Price (HUF)</th>
              <th>Unit Price</th>
              <th>Source / Date Stamp</th>
              <th style="text-align:right;">Live Check</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>

      <!-- Quick Manual Numeric Log + Local Watchlist + Day-1 Price History Chart -->
      <div class="grid-2" style="margin-top:14px;">
        <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
          <div style="font-weight:800;font-size:0.85rem;margin-bottom:8px;">Log Paid Price (Numeric Only) &amp; Set Local Alert</div>
          <div class="input-row" style="margin-bottom:8px;">
            <select id="detail-log-store" style="height:34px;border:1px solid var(--border);border-radius:8px;padding:0 8px;">
              ${ALL_STORES.map((s) => `<option>${escHtml(s.name)}</option>`).join('')}
              <option>Penny</option>
            </select>
            <input id="detail-log-price" type="number" min="1" placeholder="Paid HUF" value="${defaultShelfPrice}" style="width:110px;height:34px;border:1px solid var(--border);border-radius:8px;padding:0 8px;" />
            <button type="button" class="btn btn-navy btn-sm" id="btn-detail-log">Log Price</button>
          </div>
          <div class="input-row">
            <input id="detail-alert-target" type="number" min="1" placeholder="Alert below HUF..." value="${existingAlert ? existingAlert.targetPrice : (cheapest ? Math.round(cheapest[1].price * 0.9) : '')}" style="flex:1;height:34px;border:1px solid var(--border);border-radius:8px;padding:0 8px;" />
            <button type="button" class="btn btn-sm" id="btn-detail-alert">${existingAlert ? 'Update Alert' : 'Set Drop Alert'}</button>
          </div>
          <div id="detail-action-msg" class="small-muted" style="margin-top:6px;">
            ${existingAlert ? `Active local alert: notify below ${fmtHuf(existingAlert.targetPrice)}.` : 'Saved strictly on your device (no photos or loyalty IDs collected).'}
          </div>
        </div>

        <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
          <div style="font-weight:800;font-size:0.85rem;margin-bottom:2px;">Price History &amp; Chain Spread (Starts Day 1 · 2026-12-25)</div>
          <div class="small-muted" style="margin-bottom:6px;">Dated GVH Árfigyelő snapshot figures + your numeric logs only — zero invented past trends.</div>
          <div id="detail-history-chart" class="chart-wrap"></div>
        </div>
      </div>
    `;

    card.scrollIntoView({ behavior: 'smooth', block: 'start' });

    document.getElementById('btn-close-detail').addEventListener('click', () => { card.style.display = 'none'; });
    document.getElementById('btn-add-basket').addEventListener('click', () => addToBasket(prod));

    const updateDetailCalc = () => {
      const pVal = Number(document.getElementById('detail-shelf-price').value);
      const qVal = Number(document.getElementById('detail-shelf-qty').value);
      const uVal = document.getElementById('detail-shelf-unit').value;
      const u = calcUnitPrice(pVal, qVal, uVal);
      document.getElementById('detail-unit-out').textContent = u ? `${fmtHuf(u.perUnit)} / ${u.baseUnit}` : '—';
      const v = computeVerdict(pVal, prod);
      const vBox = document.getElementById('detail-verdict-box');
      vBox.className = `verdict-box ${v.cls}`;
      vBox.innerHTML = `<span class="verdict-tag">${escHtml(v.label)}</span><div style="flex:1;font-size:0.84rem;line-height:1.35;">${escHtml(v.reason)}</div>`;
    };
    ['detail-shelf-price', 'detail-shelf-qty', 'detail-shelf-unit'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateDetailCalc);
      document.getElementById(id).addEventListener('change', updateDetailCalc);
    });
    updateDetailCalc();

    mountLandedComparator('detail-landed-mount', {
      localShop: cheapest ? `${cheapest[0]}` : '',
      localPrice: cheapest ? cheapest[1].price : 0,
      localSourceKind: cheapest ? (cheapest[1].source === 'user' ? 'user' : 'gvh') : 'trial',
      localSourceDate: cheapest ? cheapest[1].date : '2026-12-25',
      onlinePrice: cheapest ? cheapest[1].price : 0,
      presetKey: defaultOnlinePreset,
      product: prod
    });

    document.getElementById('btn-detail-log').addEventListener('click', () => {
      const store = document.getElementById('detail-log-store').value;
      const price = Number(document.getElementById('detail-log-price').value);
      if (!price || price <= 0) return;
      addPaidPriceLog({ productId: prod.id, ean: prod.ean || '', name: prod.name, store, price, date: todayLocalISO() });
      openProductDetail(prod, sourceBadge, defaultOnlinePreset);
      document.getElementById('detail-action-msg').innerHTML = `<strong style="color:var(--emerald)">Logged ${fmtHuf(price)} at ${escHtml(store)} locally!</strong>`;
    });

    document.getElementById('btn-detail-alert').addEventListener('click', () => {
      const target = Number(document.getElementById('detail-alert-target').value);
      if (!target || target <= 0) return;
      state.alerts = state.alerts.filter((a) => a.productId !== prod.id);
      state.alerts.unshift({ productId: prod.id, name: prod.name, ean: prod.ean || '', targetPrice: target, createdAt: todayLocalISO() });
      saveJSON(STORAGE_KEYS.alerts, state.alerts);
      const triggered = cheapest && cheapest[1].price <= target;
      document.getElementById('detail-action-msg').innerHTML = triggered
        ? `<strong style="color:var(--emerald)">ALERT HIT! ${escHtml(cheapest[0])} is already ${fmtHuf(cheapest[1].price)} (≤ ${fmtHuf(target)})!</strong>`
        : `<strong style="color:var(--blue)">Local alert saved for ≤ ${fmtHuf(target)}.</strong>`;
      renderHistoryAndAlerts();
    });

    renderHistorySvg(prod);
  }

  function renderHistorySvg(prod) {
    const wrap = document.getElementById('detail-history-chart');
    const points = [];
    const seen = new Set();
    const addPoint = (point, key) => {
      const price = Number(point.price);
      if (!point.date || !Number.isFinite(price) || price <= 0 || seen.has(key)) return;
      seen.add(key);
      points.push({ ...point, price });
    };
    const snapshotDate = state.seedMeta?.snapshotDate || '2026-12-25';
    for (const [store, info] of Object.entries(prod.stores || {})) {
      addPoint({ store, price: info.p, date: snapshotDate, kind: 'gvh' }, `gvh|${store}|${snapshotDate}|${info.p}`);
    }
    for (const log of getProductUserLogs(prod)) {
      const key = log.id ? `log-id|${log.id}` : `log|${log.store}|${log.date}|${log.price}|${log.productId || ''}|${log.ean || ''}|${log.name || ''}`;
      addPoint({ store: log.store, price: log.price, date: log.date, kind: 'user' }, key);
    }
    if (!points.length) {
      wrap.innerHTML = '<div class="small-muted" style="padding:14px 0;">No logged or GVH snapshot prices yet. Log a numeric paid price on the left to start tracking from Day 1 (2026-12-25).</div>';
      return;
    }

    points.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.store).localeCompare(String(b.store)) || a.kind.localeCompare(b.kind));
    const maxP = Math.max(...points.map((p) => p.price));
    const minP = Math.min(...points.map((p) => p.price));
    const barH = 22;
    const gap = 8;
    const svgH = points.length * (barH + gap) + 14;
    const bars = points.map((pt, i) => {
      const y = i * (barH + gap) + 6;
      const w = Math.max(24, Math.round((pt.price / maxP) * 210));
      const fill = pt.kind === 'user' ? '#7e22ce' : (pt.price === minP ? '#059669' : '#2563eb');
      const label = `${pt.date} · ${pt.store} · ${pt.kind === 'user' ? 'log' : 'GVH'}`;
      return `
        <text x="0" y="${y + 15}" font-size="10" fill="#334155" font-weight="700">${escHtml(label.slice(0, 31))}</text>
        <rect x="148" y="${y + 2}" width="${w}" height="${barH - 4}" rx="5" fill="${fill}" opacity="0.9"></rect>
        <text x="${154 + w}" y="${y + 15}" font-size="11" fill="#0f172a" font-weight="800">${escHtml(fmtHuf(pt.price))}</text>
      `;
    }).join('');

    wrap.innerHTML = `<svg viewBox="0 0 430 ${svgH}" width="100%" height="${svgH}" role="img" aria-label="Chronological raw price observations with source dates">${bars}</svg>`;
  }

  // Standalone Unit Price & Shrinkflation Calculator
  function renderCalc() {
    const ap = Number(document.getElementById('calc-a-price').value);
    const aq = Number(document.getElementById('calc-a-qty').value);
    const au = document.getElementById('calc-a-unit').value;
    const bp = Number(document.getElementById('calc-b-price').value);
    const bq = Number(document.getElementById('calc-b-qty').value);
    const bu = document.getElementById('calc-b-unit').value;

    const ua = calcUnitPrice(ap, aq, au);
    const ub = calcUnitPrice(bp, bq, bu);
    document.getElementById('calc-a-out').textContent = ua ? `${fmtHuf(ua.perUnit)} / ${ua.baseUnit}` : 'Enter valid values';
    document.getElementById('calc-b-out').textContent = ub ? `${fmtHuf(ub.perUnit)} / ${ub.baseUnit}` : 'Enter valid values';

    const box = document.getElementById('calc-verdict-box');
    if (!ua || !ub) { box.innerHTML = ''; return; }
    if (ua.baseUnit !== ub.baseUnit) {
      box.innerHTML = `<div class="notice notice-warn">Units differ (${ua.baseUnit} vs ${ub.baseUnit}) — convert both to weight (g/kg), volume (ml/L), or pieces (db) for a direct comparison.</div>`;
      return;
    }
    const exactHigh = Math.max(ua.perUnit, ub.perUnit);
    const exactLow = Math.min(ua.perUnit, ub.perUnit);
    const high = Math.round(exactHigh);
    const low = Math.round(exactLow);
    const cheaperPct = ((exactHigh - exactLow) / exactHigh) * 100;
    const moreExpensiveExactPct = ((exactHigh - exactLow) / exactLow) * 100;
    const moreExpensivePct = low > 0 ? ((high - low) / low) * 100 : moreExpensiveExactPct;
    if (cheaperPct < 0.5) {
      box.innerHTML = `<div class="verdict-box verdict-wait"><span class="verdict-tag">TIE</span><div>Both packs cost virtually the same per ${ua.baseUnit} (${fmtHuf(ua.perUnit)}/${ua.baseUnit}).</div></div>`;
      return;
    }
    const aCheaper = ua.perUnit < ub.perUnit;
    const cheaper = aCheaper ? 'A' : 'B';
    const pricier = aCheaper ? 'B' : 'A';
    box.innerHTML = `<div class="verdict-box verdict-buy"><span class="verdict-tag">OPTION ${cheaper} WINS</span><div>
      Option ${cheaper} is <strong>${Math.round(cheaperPct)}% cheaper</strong> than Option ${pricier} (${cheaperPct.toFixed(1)}% using unrounded prices; base: Option ${pricier}'s unit price ${fmtHuf(high)}/${ua.baseUnit} displayed).<br/>
      Option ${pricier} is <strong>${moreExpensivePct.toFixed(1)}% more expensive</strong> than Option ${cheaper} (using displayed rounded unit prices; base: Option ${cheaper}'s unit price ${fmtHuf(low)}/${ua.baseUnit}; ${moreExpensiveExactPct.toFixed(1)}% using unrounded prices; +${fmtHuf(exactHigh - exactLow)}/${ua.baseUnit} pack penalty).
    </div></div>`;
  }

  // Reusable Separate-Channel Comparator: Channel 1 (Local Shelf) vs. Channel 2 (Online Landed)
  function mountLandedComparator(containerId, opts) {
    const mount = document.getElementById(containerId);
    if (!mount) return;
    const preset = LANDED_PRESETS[opts.presetKey] || LANDED_PRESETS.emag;
    const localPrice = opts.localPrice ?? 0;
    const onlinePrice = opts.onlinePrice ?? 0;
    let localSourceKind = opts.localSourceKind || 'trial';
    const localSourceDate = opts.localSourceDate || state.seedMeta?.snapshotDate || '2026-12-25';
    const linkedProduct = opts.product || null;
    const checkDate = todayLocalISO();
    mount.dataset.localEdited = localSourceKind === 'user' ? '1' : '0';

    const getLocalBadgeHtml = () => {
      if (localSourceKind === 'gvh') return `<span class="pill pill-dark-snap">GVH Snapshot ${escHtml(localSourceDate)}</span>`;
      if (localSourceKind === 'user') return `<span class="pill pill-dark-user">Your Shelf Price · ${escHtml(checkDate)}</span>`;
      if (localSourceKind === 'demo') return `<span class="pill pill-dark-mock">Trial Value — Not a Real Price</span>`;
      return `<span class="pill pill-dark-mock">Default Trial Value — Not a Real Price</span>`;
    };

    mount.innerHTML = `
      <div class="landed-grid">
        <div class="landed-panel lc-panel-local" data-verdict-channel="in-store">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
            <strong>Buy in Store Today — Shelf Prices Only</strong>
            <span class="lc-local-badge">${getLocalBadgeHtml()}</span>
          </div>
          <div class="small-muted lc-demo-hint" style="margin-bottom:8px;">
            ${localSourceKind === 'trial'
              ? '<strong>Empty trial input:</strong> type your own shelf price. No trial value is shown as real.'
              : (localSourceKind === 'gvh'
                ? `Pre-filled from <strong>GVH Snapshot ${escHtml(localSourceDate)}</strong> (editable to match current shelf).`
                : 'Your entered in-store shelf price (editable).')}
          </div>
          <div class="input-row">
            <div class="field">
              <label>Local Shop</label>
              <input type="text" class="lc-local-shop" value="${escHtml(opts.localShop || '')}" placeholder="Enter local shop" />
            </div>
            <div class="field">
              <label>Shelf Price (HUF, VAT/ÁFA incl.)</label>
              <input type="number" class="lc-local-price" min="0" value="${localPrice > 0 ? localPrice : ''}" placeholder="Enter your shelf price" />
            </div>
          </div>
          <div class="landed-total mono lc-local-total">—</div>
          <div class="landed-breakdown lc-local-breakdown"></div>
          <div class="small-muted lc-local-tax-note" style="margin-top:6px;">Snapshot / check date: <strong>${escHtml(localSourceDate)}</strong> · Shelf price already includes VAT/ÁFA (Hungarian 5% / 18% / 27% by category — never added twice).</div>
          <div class="lc-local-verdict" style="margin-top:10px;"></div>
        </div>

        <div class="landed-panel lc-panel-online" data-verdict-channel="online">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
            <strong>Online — Estimate, Verify at Checkout</strong>
            <select class="lc-preset-select" style="height:28px;border:1px solid var(--border);border-radius:7px;padding:0 6px;font-size:0.75rem;font-weight:700;">
              ${Object.entries(LANDED_PRESETS).map(([k, v]) => `<option value="${k}" ${k === (opts.presetKey || 'emag') ? 'selected' : ''}>${escHtml(v.label)}</option>`).join('')}
            </select>
          </div>
          <div class="small-muted" style="margin-bottom:8px;">
            <strong>Editable Store Rule Estimate</strong> — not a live checkout price. Check date: ${escHtml(checkDate)}. Final number comes from the store checkout page.
          </div>
          <div class="input-row" style="margin-bottom:6px;">
            <div class="field">
              <label>Online Item Price (HUF, Edit)</label>
              <input type="number" class="lc-online-price" min="0" value="${onlinePrice > 0 ? onlinePrice : ''}" placeholder="Enter item price" />
            </div>
            <div class="field">
              <label>Cross-Border Tax % (Default 0)</label>
              <input type="number" class="lc-tax-pct" step="0.1" min="0" max="50" value="${preset.taxPct}" />
            </div>
            <div class="field">
              <label>Shipping (HUF, Est.)</label>
              <input type="number" class="lc-shipping" min="0" value="${preset.shipping}" />
            </div>
          </div>
          <div class="input-row">
            <div class="field">
              <label>Min Order / Free-Ship (HUF)</label>
              <input type="number" class="lc-min-order" min="0" value="${preset.minOrder}" />
            </div>
            <div class="field">
              <label>Delivery Est. (Days)</label>
              <input type="text" class="lc-days" value="${preset.daysMin}–${preset.daysMax}" />
            </div>
          </div>
          <div class="small-muted lc-tax-note" style="margin-top:6px;">
            <strong>Editable Store Rule Estimate:</strong> ${escHtml(preset.taxNote)} ·
            <a class="lc-terms-link" href="${escHtml(preset.termsUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-weight:700;">${escHtml(preset.termsLabel)} ↗</a>
          </div>
          <div class="landed-total mono lc-online-total">—</div>
          <div class="landed-breakdown lc-online-breakdown"></div>
          <div class="lc-online-verdict" style="margin-top:10px;"></div>
        </div>
      </div>
    `;

    const recalc = () => {
      const lShop = mount.querySelector('.lc-local-shop').value.trim() || 'Local Shop';
      const lPrice = Math.max(0, Number(mount.querySelector('.lc-local-price').value) || 0);
      const oPrice = Math.max(0, Number(mount.querySelector('.lc-online-price').value) || 0);
      const taxPct = Math.max(0, Number(mount.querySelector('.lc-tax-pct').value) || 0);
      const shipRaw = Math.max(0, Number(mount.querySelector('.lc-shipping').value) || 0);
      const minOrder = Math.max(0, Number(mount.querySelector('.lc-min-order').value) || 0);
      const daysStr = mount.querySelector('.lc-days').value.trim() || '1–3';
      const pKey = mount.querySelector('.lc-preset-select').value;
      const curPreset = LANDED_PRESETS[pKey] || preset;

      const taxAmt = Math.round(oPrice * (taxPct / 100));
      const effectiveShip = (curPreset.freeShipThreshold && minOrder > 0 && oPrice >= minOrder) ? 0 : shipRaw;
      const onlineLanded = oPrice + taxAmt + effectiveShip;
      const minGap = (!curPreset.freeShipThreshold && minOrder > 0 && oPrice < minOrder) ? (minOrder - oPrice) : 0;
      const effectiveCheckoutSpend = onlineLanded + minGap;

      mount.querySelector('.lc-local-badge').innerHTML = getLocalBadgeHtml();
      const localTagText = localSourceKind === 'gvh'
        ? `GVH Snapshot ${localSourceDate} (${lShop})`
        : (localSourceKind === 'user' ? `Your entered price (${lShop})` : 'Trial input — no price entered');
      mount.querySelector('.lc-local-total').textContent = lPrice > 0 ? `${fmtHuf(lPrice)} · ${localTagText}` : '— · no trial price shown';
      mount.querySelector('.lc-local-breakdown').innerHTML = lPrice > 0
        ? `Shelf ${fmtHuf(lPrice)} · <strong>VAT/ÁFA included (5% / 18% / 27% by HU category — no checkout tax added)</strong> · 0 Ft shipping · In-store pickup (0 days) · ${localSourceKind === 'gvh' ? `Snapshot date ${escHtml(localSourceDate)}` : `Check date ${escHtml(checkDate)}`}.`
        : 'Enter your own shelf price. No trial value is displayed as a real price.';

      const localVEl = mount.querySelector('.lc-local-verdict');
      if (lPrice <= 0) {
        localVEl.innerHTML = `<div class="verdict-box verdict-wait" style="margin:0;"><span class="verdict-tag">ENTER SHELF PRICE</span><div style="flex:1;font-size:0.8rem;">Type your own shelf price. The field is intentionally empty; no trial price is presented as real.</div></div>`;
      } else if (linkedProduct && Object.keys(getMergedPrices(linkedProduct)).length > 0) {
        const lv = computeVerdict(lPrice, linkedProduct);
        const outInfo = getOutlierInfo(linkedProduct);
        const inStoreTag = lv.code === 'BUY' ? 'BUY IN STORE TODAY' : (lv.code === 'RIPOFF' ? 'RIPOFF — CHECK SHELF' : 'WAIT — CHECK SHELF');
        localVEl.innerHTML = `
          <div class="verdict-box ${lv.cls}" style="margin:0;">
            <span class="verdict-tag">${inStoreTag}</span>
            <div style="flex:1;font-size:0.8rem;line-height:1.38;">
              <strong>In-store shelf verdict (shelf prices only · snapshot ${escHtml(localSourceDate)}):</strong> ${escHtml(lv.reason)}
              ${outInfo.isOutlier ? '<br/><strong style="color:var(--red);">⚠ Extreme GVH feed outlier — verify on shelf.</strong>' : ''}
            </div>
          </div>`;
      } else {
        localVEl.innerHTML = `
          <div class="verdict-box verdict-buy" style="margin:0;">
            <span class="verdict-tag">IN-STORE — ENTERED PRICE</span>
            <div style="flex:1;font-size:0.8rem;line-height:1.38;">
              <strong>Buy in store today:</strong> ${fmtHuf(lPrice)} at ${escHtml(lShop)} (VAT/ÁFA included, 0 days pickup, check date ${escHtml(checkDate)}). No GVH comparison product linked to this trial input.
            </div>
          </div>`;
      }

      mount.querySelector('.lc-online-total').textContent = oPrice > 0 ? `${fmtHuf(onlineLanded)} · Est. ${escHtml(daysStr)} days` : '— · no trial price shown';
      mount.querySelector('.lc-online-breakdown').innerHTML = oPrice > 0
        ? `Item ${fmtHuf(oPrice)} + Cross-Border Tax ${fmtHuf(taxAmt)} (${taxPct}%) + Shipping ${fmtHuf(effectiveShip)}${minGap > 0 ? ` + Min-order gap ${fmtHuf(minGap)}` : ''} · <em>Editable Store Rule Estimate — check date ${escHtml(checkDate)}; verify final total at checkout</em>`
        : 'Enter your own online item price. No trial online price is displayed as a real price.';

      const onlineVEl = mount.querySelector('.lc-online-verdict');
      if (oPrice <= 0) {
        onlineVEl.innerHTML = `<div class="verdict-box verdict-wait" style="margin:0;"><span class="verdict-tag">ENTER ONLINE PRICE</span><div style="flex:1;font-size:0.8rem;">Enter an online item price to calculate the separate online estimate. This is not combined with the in-store verdict.</div></div>`;
      } else if (minGap > 0) {
        onlineVEl.innerHTML = `
          <div class="verdict-box verdict-ripoff" style="margin:0;">
            <span class="verdict-tag">ONLINE ESTIMATE — CHECKOUT BLOCKED</span>
            <div style="flex:1;font-size:0.8rem;line-height:1.38;">
              <strong>Online estimate (${escHtml(curPreset.storeName)} · check date ${escHtml(checkDate)}):</strong> Checkout blocked until basket &ge; ${fmtHuf(minOrder)} (<strong>+${fmtHuf(minGap)} filler needed</strong>; forced checkout &ge; ${fmtHuf(effectiveCheckoutSpend)}, est. ${escHtml(daysStr)} days). Final number comes from checkout.
            </div>
          </div>`;
      } else if (curPreset.freeShipThreshold && minOrder > 0 && oPrice < minOrder) {
        onlineVEl.innerHTML = `
          <div class="verdict-box verdict-wait" style="margin:0;">
            <span class="verdict-tag">ONLINE ESTIMATE — SHIPPING APPLIES</span>
            <div style="flex:1;font-size:0.8rem;line-height:1.38;">
              <strong>Online estimate (${escHtml(curPreset.storeName)} · check date ${escHtml(checkDate)}):</strong> Est. landed ${fmtHuf(onlineLanded)} (+${fmtHuf(effectiveShip)} shipping; +${fmtHuf(minOrder - oPrice)} more for est. free shipping; ${escHtml(daysStr)} days). Verify at checkout.
            </div>
          </div>`;
      } else {
        onlineVEl.innerHTML = `
          <div class="verdict-box verdict-buy" style="margin:0;background:var(--blue-bg);border-color:#93c5fd;">
            <span class="verdict-tag" style="background:var(--blue);">ONLINE ESTIMATE — VERIFY</span>
            <div style="flex:1;font-size:0.8rem;line-height:1.38;">
              <strong>Online estimate (${escHtml(curPreset.storeName)} · check date ${escHtml(checkDate)}):</strong> Est. landed ${fmtHuf(onlineLanded)} (est. ${escHtml(daysStr)} days delivery). Editable store rule estimate — final number comes from checkout.
            </div>
          </div>`;
      }
    };

    mount.querySelector('.lc-preset-select').addEventListener('change', (e) => {
      const p = LANDED_PRESETS[e.target.value];
      if (!p) return;
      mount.querySelector('.lc-tax-pct').value = p.taxPct;
      mount.querySelector('.lc-shipping').value = p.shipping;
      mount.querySelector('.lc-min-order').value = p.minOrder;
      mount.querySelector('.lc-days').value = `${p.daysMin}–${p.daysMax}`;
      mount.querySelector('.lc-tax-note').innerHTML = `
        <strong>Editable Store Rule Estimate:</strong> ${escHtml(p.taxNote)} ·
        <a class="lc-terms-link" href="${escHtml(p.termsUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-weight:700;">${escHtml(p.termsLabel)} ↗</a>
      `;
      recalc();
    });

    ['.lc-local-price', '.lc-local-shop'].forEach((sel) => {
      mount.querySelector(sel).addEventListener('input', () => {
        if (localSourceKind === 'trial' || localSourceKind === 'demo') {
          localSourceKind = 'user';
          mount.dataset.localEdited = '1';
          mount.querySelector('.lc-demo-hint').innerHTML = 'Your entered in-store shelf price (editable).';
        }
      });
    });

    mount.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', recalc));
    recalc();
  }

  // Shopping List & Cheapest Basket by Shop
  function addToBasket(prod) {
    const existing = state.basket.find((b) => b.id === prod.id);
    if (existing) existing.qty += 1;
    else state.basket.push({ id: prod.id, name: prod.name, ean: prod.ean || '', qty: 1 });
    saveJSON(STORAGE_KEYS.basket, state.basket);
    updateLocalCounts();
    renderBasket();
    const btn = document.getElementById('btn-add-basket');
    if (btn) { btn.textContent = 'Added ✓'; setTimeout(() => { btn.textContent = '+ Add to Basket'; }, 1200); }
  }

  function seedSampleBasket() {
    const multi = state.products.filter((p) => Object.keys(p.stores || {}).length >= 3 && !getOutlierInfo(p).isOutlier);
    const picks = multi.slice(0, 5);
    state.basket = picks.map((p) => ({ id: p.id, name: p.name, ean: p.ean || '', qty: 1 }));
    saveJSON(STORAGE_KEYS.basket, state.basket);
    updateLocalCounts();
    renderBasket();
  }

  function computeCheapestBasketRanking() {
    const storeStats = {};
    let splitTotal = 0;
    let splitCovered = 0;
    const splitAllocations = [];
    const splitMissing = [];

    for (const [itemIndex, item] of state.basket.entries()) {
      const prod = state.products.find((p) => p.id === item.id) || { id: item.id, name: item.name, ean: item.ean, stores: {} };
      const merged = getMergedPrices(prod);
      const entries = Object.entries(merged).filter(([, info]) => Number.isFinite(Number(info.price)) && Number(info.price) > 0);
      if (entries.length) {
        const minEntry = entries.sort((a, b) => a[1].price - b[1].price)[0];
        const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
        const lineTotal = minEntry[1].price * qty;
        splitTotal += lineTotal;
        splitCovered += 1;
        splitAllocations.push({ item: item.name, store: minEntry[0], price: minEntry[1].price, source: minEntry[1].source, date: minEntry[1].date, qty, total: lineTotal });
      } else {
        splitMissing.push(item.name);
      }
      for (const [store, info] of entries) {
        if (!storeStats[store]) storeStats[store] = { store, total: 0, covered: 0, coveredIndexes: [], coveredItems: [], missingItems: [] };
        const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
        storeStats[store].total += info.price * qty;
        storeStats[store].covered += 1;
        storeStats[store].coveredIndexes.push(itemIndex);
        storeStats[store].coveredItems.push(item.name);
      }
    }

    const ranked = Object.values(storeStats).map((stat) => {
      const covered = new Set(stat.coveredIndexes);
      stat.missingItems = state.basket.filter((_, i) => !covered.has(i)).map((item) => item.name);
      stat.subsetKey = stat.coveredIndexes.join(',');
      return stat;
    });
    return { ranked, splitTotal, splitCovered, splitAllocations, splitMissing };
  }

  function renderBasket() {
    const grid = document.getElementById('basket-summary-grid');
    const listEl = document.getElementById('basket-items-list');
    if (!state.basket.length) {
      grid.innerHTML = '';
      listEl.innerHTML = '<div class="empty-state">Your shopping list is empty. Search products in <strong>Sniper</strong> and click <strong>+ Add to Basket</strong>, or click <strong>Load Real Sample Basket</strong> above.</div>';
      return;
    }

    const { ranked, splitTotal, splitCovered, splitAllocations, splitMissing } = computeCheapestBasketRanking();
    const totalItems = state.basket.length;
    const completeRanked = ranked.filter((r) => r.covered === totalItems).sort((a, b) => a.total - b.total);

    let cardsHtml = '';
    if (completeRanked.length) {
      cardsHtml += completeRanked.slice(0, 5).map((r, idx) => `
        <div class="basket-card ${idx === 0 ? 'winner' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${escHtml(r.store)}</strong>
            ${idx === 0 ? '<span class="pill pill-dark-live">CHEAPEST COMPLETE BASKET</span>' : ''}
          </div>
          <div class="price-big mono" style="margin:6px 0 2px;">${fmtHuf(r.total)}</div>
          <div class="small-muted">Complete coverage: ${r.covered}/${totalItems} items priced (GVH · 2026-12-25 + logs)</div>
        </div>
      `).join('');
    } else if (ranked.length) {
      const subsets = new Map();
      ranked.forEach((r) => {
        if (!subsets.has(r.subsetKey)) subsets.set(r.subsetKey, []);
        subsets.get(r.subsetKey).push(r);
      });
      const groups = [...subsets.values()].sort((a, b) => b[0].covered - a[0].covered || a[0].subsetKey.localeCompare(b[0].subsetKey));
      cardsHtml += groups.map((group) => {
        group.sort((a, b) => a.total - b.total);
        const coveredItems = group[0].coveredItems.map(escHtml).join(', ');
        const missingItems = group[0].missingItems.map(escHtml).join(', ');
        return `
          <div style="grid-column:1/-1;"><strong>Partial-shop comparison · same covered items (${group[0].covered}/${totalItems}):</strong> ${coveredItems}</div>
          ${group.slice(0, 5).map((r, idx) => `
            <div class="basket-card ${idx === 0 ? 'winner' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${escHtml(r.store)}</strong>
                ${idx === 0 ? '<span class="pill pill-dark-warn">LOWEST FOR THESE ITEMS</span>' : ''}
              </div>
              <div class="price-big mono" style="margin:6px 0 2px;">${fmtHuf(r.total)}</div>
              <div class="small-muted">Partial coverage: ${r.covered}/${totalItems} items priced. Missing: ${missingItems || 'none'}.</div>
            </div>
          `).join('')}
        `;
      }).join('');
    } else {
      cardsHtml += `<div class="basket-card" style="grid-column:1/-1;"><strong>No complete single-shop price coverage</strong><div class="small-muted">No basket items have a tracked price. Missing: ${state.basket.map((item) => escHtml(item.name)).join(', ')}.</div></div>`;
    }
    if (splitCovered > 0) {
      const splitLabel = splitMissing.length ? 'Partial split coverage' : 'Split-Shop Optimum';
      const allocationHtml = splitAllocations.map((a) => `${escHtml(a.item)} × ${a.qty}: ${escHtml(a.store)} · ${fmtHuf(a.total)} (${a.source === 'user' ? 'User logged' : 'GVH snapshot'} · ${escHtml(a.date)})`).join('<br>');
      cardsHtml += `
        <div class="basket-card" style="border-color:var(--blue);background:var(--blue-bg);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${splitLabel}</strong>
            <span class="pill ${splitMissing.length ? 'pill-dark-warn' : 'pill-dark-snap'}">${splitMissing.length ? `PARTIAL · ${splitCovered}/${totalItems}` : 'MULTI-SHOP · COMPLETE'}</span>
          </div>
          <div class="price-big mono" style="margin:6px 0 2px;">${fmtHuf(splitTotal)}</div>
          <div class="small-muted">${splitMissing.length ? `Partial subtotal for ${splitCovered}/${totalItems} priced items. Missing: ${splitMissing.map(escHtml).join(', ')}.` : `All ${totalItems} items priced at their cheapest tracked chain.`}<br><strong>Allocations:</strong><br>${allocationHtml}</div>
        </div>
      `;
    }
    grid.innerHTML = cardsHtml;

    listEl.innerHTML = `
      <div style="overflow-x:auto;">
        <table class="store-table">
          <thead><tr><th>Item</th><th>Qty</th><th>Best Tracked Shop</th><th>Line Total</th><th style="text-align:right;">Action</th></tr></thead>
          <tbody>
            ${state.basket.map((item, idx) => {
              const prod = state.products.find((p) => p.id === item.id) || { id: item.id, name: item.name, ean: item.ean, stores: {} };
              const merged = getMergedPrices(prod);
              const entries = Object.entries(merged).sort((a, b) => a[1].price - b[1].price);
              const best = entries[0];
              return `
                <tr>
                  <td><strong>${escHtml(item.name)}</strong></td>
                  <td class="mono" style="white-space:nowrap;">
                    <button type="button" class="btn btn-sm" data-bqty="${idx}" data-delta="-1">-</button>
                    <span style="padding:0 6px;">${item.qty}</span>
                    <button type="button" class="btn btn-sm" data-bqty="${idx}" data-delta="1">+</button>
                  </td>
                  <td>${best ? `<span class="pill ${best[1].source === 'user' ? 'pill-dark-user' : 'pill-dark-snap'}">${escHtml(best[0])}: ${fmtHuf(best[1].price)} · ${best[1].source === 'user' ? 'User logged' : 'GVH snapshot'} ${escHtml(best[1].date)}</span>` : '<span class="small-muted">No snapshot price</span>'}</td>
                  <td class="mono" style="font-weight:800;">${best ? fmtHuf(best[1].price * item.qty) : '—'}</td>
                  <td style="text-align:right;"><button type="button" class="btn btn-sm" data-bdel="${idx}">Remove</button></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    listEl.querySelectorAll('[data-bqty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.bqty);
        const d = Number(btn.dataset.delta);
        state.basket[i].qty = Math.max(1, (state.basket[i].qty || 1) + d);
        saveJSON(STORAGE_KEYS.basket, state.basket);
        updateLocalCounts();
        renderBasket();
      });
    });
    listEl.querySelectorAll('[data-bdel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.basket.splice(Number(btn.dataset.bdel), 1);
        saveJSON(STORAGE_KEYS.basket, state.basket);
        updateLocalCounts();
        renderBasket();
      });
    });
  }

  // Budapest Shop Map (Leaflet + Official GVH Budapest Store Coordinates + Photon OSM Live Search)
  function renderMapChainChips() {
    const chains = ['All', ...Array.from(new Set(state.shops.map((s) => s.chain))).sort()];
    const wrap = document.getElementById('map-chain-chips');
    wrap.innerHTML = chains.map((c) => `
      <button type="button" class="chip ${c === state.selectedMapChain ? 'active' : ''}" data-mchain="${escHtml(c)}">${escHtml(c)}</button>
    `).join('');
    wrap.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedMapChain = btn.dataset.mchain;
        renderMapChainChips();
        renderMapMarkers();
      });
    });
  }

  function initOrRefreshMap() {
    if (typeof L === 'undefined') return;
    if (!state.map) {
      state.map = L.map('bp-map').setView([state.userPos.lat, state.userPos.lon], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(state.map);
    } else {
      state.map.invalidateSize();
    }
    renderMapMarkers();
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getChainColor(chain) {
    const f = ALL_STORES.find((s) => s.name === chain) || EXTRA_STORES[chain];
    return f ? f.color : '#0b132b';
  }

  function renderMapMarkers() {
    if (!state.map) return;
    state.mapMarkers.forEach((m) => m.remove());
    state.mapMarkers = [];

    const filtered = state.selectedMapChain === 'All'
      ? state.shops
      : state.shops.filter((s) => s.chain === state.selectedMapChain);

    const withDist = filtered.map((s) => ({
      ...s,
      distKm: haversineKm(state.userPos.lat, state.userPos.lon, s.lat, s.lon)
    })).sort((a, b) => a.distKm - b.distKm);

    for (const s of withDist) {
      const marker = L.circleMarker([s.lat, s.lon], {
        radius: 7,
        fillColor: getChainColor(s.chain),
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.92
      }).addTo(state.map);
      const gmaps = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
      marker.bindPopup(`
        <strong>${escHtml(s.name)}</strong><br/>
        <span style="font-size:12px;color:#475569;">${escHtml(s.addr)}</span><br/>
        <span style="font-size:12px;">${s.distKm.toFixed(1)} km from ${state.userPos.isGps ? 'you' : 'Deák Ferenc tér'}</span><br/>
        <a href="${gmaps}" target="_blank" rel="noopener noreferrer" style="font-weight:700;color:#059669;">Navigate in Google Maps ↗</a>
      `);
      state.mapMarkers.push(marker);
    }

    const nearestWrap = document.getElementById('map-nearest-list');
    nearestWrap.innerHTML = `
      <div style="font-weight:800;font-size:0.86rem;margin-bottom:8px;">
        Closest ${escHtml(state.selectedMapChain === 'All' ? 'Budapest Shops' : state.selectedMapChain + ' Stores')} (${state.userPos.isGps ? 'to your GPS' : 'to Central Budapest — Deák tér'})
      </div>
      <div class="result-grid">
        ${withDist.slice(0, 6).map((s) => `
          <div style="border:1px solid var(--border);border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-weight:800;font-size:0.85rem;">
                <span class="store-dot" style="background:${getChainColor(s.chain)}"></span> ${escHtml(s.name)}
              </div>
              <div class="small-muted">${escHtml(s.addr)} · <strong class="mono">${s.distKm.toFixed(1)} km</strong></div>
            </div>
            <a class="btn btn-sm" href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}" target="_blank" rel="noopener noreferrer">Go ↗</a>
          </div>
        `).join('')}
      </div>
    `;
  }

  function locateUserOnMap() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      state.userPos = { lat: pos.coords.latitude, lon: pos.coords.longitude, isGps: true };
      if (state.map) state.map.setView([state.userPos.lat, state.userPos.lon], 14);
      renderMapMarkers();
    }, () => {
      alert('Location permission denied — staying centered on Budapest (Deák Ferenc tér).');
    });
  }

  function highlightCheapestShopOnMap() {
    const { ranked } = computeCheapestBasketRanking();
    if (!ranked.length) {
      alert('Add items to your Shopping Basket first (or load the sample basket) so we can highlight the cheapest chain on the Budapest map!');
      return;
    }
    state.selectedMapChain = ranked[0].store;
    renderMapChainChips();
    renderMapMarkers();
  }

  async function searchPhotonMap() {
    const q = document.getElementById('map-photon-input').value.trim();
    if (!q) return;
    try {
      const res = await fetch(`https://photon.komoot.io/api/?q=${enc(q + ' Budapest')}&lat=47.4979&lon=19.0402&limit=1`);
      const data = await res.json();
      const feat = data.features?.[0];
      if (!feat) { alert('Location not found in Budapest.'); return; }
      const [lon, lat] = feat.geometry.coordinates;
      state.userPos = { lat, lon, isGps: true };
      if (state.map) {
        state.map.setView([lat, lon], 14);
        L.marker([lat, lon]).addTo(state.map).bindPopup(`<strong>${escHtml(feat.properties?.name || q)}</strong>`).openPopup();
      }
      renderMapMarkers();
    } catch (err) {
      alert(`Map search failed: ${err.message}`);
    }
  }

  // Local Numeric Price Logs, Watchlist Alerts & JSON Backup
  function addPaidPriceLog(entry) {
    state.logs.unshift({ ...entry, id: makeLocalId('log') });
    saveJSON(STORAGE_KEYS.logs, state.logs);
    updateLocalCounts();
    renderHistoryAndAlerts();
  }

  function renderHistoryAndAlerts() {
    const logsEl = document.getElementById('logged-prices-list');
    if (!state.logs.length) {
      logsEl.innerHTML = '<div class="small-muted">No manual numeric prices logged yet. Log a paid price above or from any product page.</div>';
    } else {
      logsEl.innerHTML = `
        <div style="overflow-x:auto;">
          <table class="store-table">
            <thead><tr><th>Product</th><th>Store</th><th>Paid</th><th>Date</th><th></th></tr></thead>
            <tbody>
              ${state.logs.slice(0, 12).map((l, idx) => `
                <tr>
                  <td><strong>${escHtml(l.name)}</strong></td>
                  <td>${escHtml(l.store)}</td>
                  <td class="mono" style="font-weight:800;">${fmtHuf(l.price)}</td>
                  <td class="mono small-muted">${escHtml(l.date)}</td>
                  <td style="text-align:right;"><button type="button" class="btn btn-sm" data-del-log="${idx}">×</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      logsEl.querySelectorAll('[data-del-log]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.logs.splice(Number(btn.dataset.delLog), 1);
          saveJSON(STORAGE_KEYS.logs, state.logs);
          updateLocalCounts();
          renderHistoryAndAlerts();
        });
      });
    }

    const alertsEl = document.getElementById('alerts-list');
    if (!state.alerts.length) {
      alertsEl.innerHTML = '<div class="small-muted">No target price alerts set yet. Open any product in <strong>Sniper</strong> to set a local HUF target.</div>';
    } else {
      alertsEl.innerHTML = state.alerts.map((a, idx) => {
        const prod = state.products.find((p) => p.id === a.productId);
        const merged = prod ? getMergedPrices(prod) : {};
        const minNow = Object.values(merged).map((v) => v.price).sort((x, y) => x - y)[0];
        const hit = minNow !== undefined && minNow <= a.targetPrice;
        return `
          <div style="border:1px solid var(--border);border-radius:10px;padding:9px 10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;background:${hit ? 'var(--emerald-bg)' : '#fff'};">
            <div>
              <div style="font-weight:800;font-size:0.84rem;">${escHtml(a.name)}</div>
              <div class="small-muted mono">Target: ≤ ${fmtHuf(a.targetPrice)} ${minNow !== undefined ? `· Best tracked: ${fmtHuf(minNow)}` : ''} ${hit ? '· TARGET HIT!' : ''}</div>
            </div>
            <div style="display:flex;gap:5px;">
              <a class="btn btn-sm" href="https://www.arukereso.hu/CategorySearch.php?st=${enc(a.name)}" target="_blank" rel="noopener noreferrer">Check ↗</a>
              <button type="button" class="btn btn-sm" data-del-alert="${idx}">×</button>
            </div>
          </div>
        `;
      }).join('');
      alertsEl.querySelectorAll('[data-del-alert]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.alerts.splice(Number(btn.dataset.delAlert), 1);
          saveJSON(STORAGE_KEYS.alerts, state.alerts);
          renderHistoryAndAlerts();
        });
      });
    }
  }

  function exportLocalData() {
    const blob = new Blob([JSON.stringify({ basket: state.basket, logs: state.logs, alerts: state.alerts }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `price-sniper-hu-v1.1-backup-${todayLocalISO()}.json`;
    a.click();
  }

  function importLocalData() {
    const input = document.getElementById('import-data-text');
    try {
        const d = JSON.parse(input.value);
        const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
        const nonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
        const positiveNumber = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
        const optionalString = (record, key) => record[key] === undefined || typeof record[key] === 'string';
        if (!isRecord(d)) throw new Error('Backup must be a JSON object.');

        const updates = {};
        if (Object.hasOwn(d, 'basket')) {
          if (!Array.isArray(d.basket) || !d.basket.every((item) => isRecord(item) && nonEmptyString(item.id) && nonEmptyString(item.name) && (item.qty === undefined || (Number.isInteger(item.qty) && item.qty > 0)) && optionalString(item, 'ean'))) {
            throw new Error('Basket data is invalid.');
          }
          updates.basket = d.basket;
        }
        if (Object.hasOwn(d, 'logs')) {
          if (!Array.isArray(d.logs) || !d.logs.every((log) => isRecord(log) && nonEmptyString(log.name) && nonEmptyString(log.store) && positiveNumber(log.price) && nonEmptyString(log.date) && optionalString(log, 'id') && optionalString(log, 'productId') && optionalString(log, 'ean'))) {
            throw new Error('Price log data is invalid.');
          }
          updates.logs = d.logs;
        }
        if (Object.hasOwn(d, 'alerts')) {
          if (!Array.isArray(d.alerts) || !d.alerts.every((alert) => isRecord(alert) && nonEmptyString(alert.productId) && nonEmptyString(alert.name) && positiveNumber(alert.targetPrice) && optionalString(alert, 'ean') && optionalString(alert, 'createdAt'))) {
            throw new Error('Alert data is invalid.');
          }
          updates.alerts = d.alerts;
        }
        const sections = Object.keys(updates);
        if (!sections.length) throw new Error('Backup contains no supported data sections.');
        const summary = sections.map((key) => `${key} (${updates[key].length})`).join(', ');
        if (!confirm(`This will replace your current ${summary}. Sections not in this backup will be left unchanged. Continue?`)) return;

        const previous = {};
        const written = [];
        try {
          for (const key of sections) {
            previous[key] = localStorage.getItem(STORAGE_KEYS[key]);
            localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(updates[key]));
            written.push(key);
          }
        } catch (err) {
          for (const key of written.reverse()) {
            try {
              if (previous[key] === null) localStorage.removeItem(STORAGE_KEYS[key]);
              else localStorage.setItem(STORAGE_KEYS[key], previous[key]);
            } catch {}
          }
          throw new Error('Could not save the backup; your existing data was kept.');
        }
        for (const key of sections) state[key] = updates[key];
        updateLocalCounts();
        renderBasket();
        renderHistoryAndAlerts();
        input.value = '';
        alert('Backup imported!');
    } catch (err) {
      alert(`Backup not imported: ${err.message || 'invalid JSON or data.'}`);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
