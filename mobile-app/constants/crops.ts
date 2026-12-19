import type { ImageSourcePropType } from "react-native";

export type CropOption = {
  value: string;
  label: string;
  localName: string;
  keywords: string[];
  image: ImageSourcePropType;
};

export const ALL_CROPS_IMAGE: ImageSourcePropType = require("../assets/crops/all.png");

const IMG = {
  tomato: require("../assets/crops/tomato.jpg"),
  onion: require("../assets/crops/onion.png"),
  potato: require("../assets/crops/potato.jpg"),
  brinjal: require("../assets/crops/brinjal.png"),
  carrot: require("../assets/crops/carrot.png"),
  cabbage: require("../assets/crops/cabbage.png"),
  cauliflower: require("../assets/crops/cauliflower.png"),
  capsicum: require("../assets/crops/capsicum.png"),
  chilli: require("../assets/crops/chilli.jpg"),
  beans: require("../assets/crops/beans.png"),
  ladiesFinger: require("../assets/crops/ladies_finger.png"),
  beetroot: require("../assets/crops/beetroot.png"),
  garlic: require("../assets/crops/garlic.png"),
  ginger: require("../assets/crops/ginger.png"),
  cucumber: require("../assets/crops/cucumber.png"),
  drumstick: require("../assets/crops/drumstick.png"),
  bitterGourd: require("../assets/crops/bitter_gourd.png"),
  bottleGourd: require("../assets/crops/bottle_gourd.png"),
  ridgeGourd: require("../assets/crops/ridge_gourd.png"),
  radish: require("../assets/crops/radish.png"),
  peas: require("../assets/crops/peas.png"),
  sweetPotato: require("../assets/crops/sweet_potato.png"),
  pumpkin: require("../assets/crops/pumpkin.png"),
  chowChow: require("../assets/crops/chow_chow.png"),
  knolKhol: require("../assets/crops/knol_khol.png"),
  gourdPod: require("../assets/crops/gourd_pod.png"),
  yam: require("../assets/crops/yam.png"),
  rawBanana: require("../assets/crops/raw_banana.png"),
  ragi: require("../assets/crops/ragi.jpg"),
  paddy: require("../assets/crops/paddy.jpg"),
  maize: require("../assets/crops/maize.png"),
  groundnut: require("../assets/crops/groundnut.png"),
  cotton: require("../assets/crops/cotton.png"),
  coconut: require("../assets/crops/coconut.png"),
  arecanut: require("../assets/crops/arecanut.jpg"),
  turmeric: require("../assets/crops/turmeric.png"),
  flowers: require("../assets/crops/flowers.jpg"),
} satisfies Record<string, ImageSourcePropType>;

export const CROP_OPTIONS: CropOption[] = [
  // Core vegetables
  { value: "Tomato", label: "Tomato", localName: "ಟೊಮೇಟೊ", keywords: ["tomato", "ಟೊಮೇಟೊ", "టమాటా", "टमाटर"], image: IMG.tomato },
  { value: "Onion", label: "Onion", localName: "ಈರುಳ್ಳಿ", keywords: ["onion", "ಈರುಳ್ಳಿ", "ఉల్లిపాయ", "प्याज"], image: IMG.onion },
  { value: "Potato", label: "Potato", localName: "ಆಲೂಗಡ್ಡೆ", keywords: ["potato", "ಆಲೂಗಡ್ಡೆ", "బంగాళాదుంప", "आलू"], image: IMG.potato },
  { value: "Brinjal", label: "Brinjal", localName: "ಬದನೆಕಾಯಿ", keywords: ["brinjal", "eggplant", "ಬದನೆಕಾಯಿ", "వంకాయ", "बैंगन"], image: IMG.brinjal },
  { value: "Carrot", label: "Carrot", localName: "ಕ್ಯಾರೆಟ್", keywords: ["carrot", "ಕ್ಯಾರೆಟ್", "క్యారెట్", "गाजर"], image: IMG.carrot },
  { value: "Cabbage", label: "Cabbage", localName: "ಎಲೆಕೋಸು", keywords: ["cabbage", "ಎಲೆಕೋಸು", "ಕೋಸು", "క్యాబేజీ", "पत्ता गोभी"], image: IMG.cabbage },
  { value: "Cauliflower", label: "Cauliflower", localName: "ಹೂಕೋಸು", keywords: ["cauliflower", "ಹೂಕೋಸು", "కాలీఫ్లవర్", "फूलगोभी"], image: IMG.cauliflower },
  { value: "Capsicum", label: "Capsicum", localName: "ದಪ್ಪ ಮೆಣಸಿನಕಾಯಿ", keywords: ["capsicum", "bell pepper", "ದಪ್ಪ ಮೆಣಸಿನಕಾಯಿ", "క్యాప్సికం", "शिमला मिर्च"], image: IMG.capsicum },
  { value: "Chilly Capsicum", label: "Chilly Capsicum", localName: "ಮೆಣಸಿನಕಾಯಿ ಕ್ಯಾಪ್ಸಿಕಂ", keywords: ["chilly capsicum", "ಮೆಣಸಿನಕಾಯಿ ಕ್ಯಾಪ್ಸಿಕಂ"], image: IMG.capsicum },
  { value: "Green Chilli", label: "Green Chilli", localName: "ಮೆಣಸಿನಕಾಯಿ", keywords: ["green chilli", "chilli", "chili", "ಮೆಣಸಿನಕಾಯಿ", "మిరప", "मिर्च"], image: IMG.chilli },
  { value: "Beans", label: "Beans", localName: "ಹುರುಳಿಕಾಯಿ", keywords: ["french beans", "beans", "ಹುರುಳಿಕಾಯಿ", "ಬೀನ್ಸ್", "బీన్స్"], image: IMG.beans },
  { value: "Bunch Beans", label: "Bunch Beans", localName: "ಗೋರಿಕಾಯಿ / ಬಂಚ್ ಬೀನ್ಸ್", keywords: ["bunch beans", "ಗೋರಿಕಾಯಿ", "ಬಂಚ್ ಬೀನ್ಸ್"], image: IMG.beans },
  { value: "Ladies Finger", label: "Ladies Finger (Okra)", localName: "ಬೆಂಡೆಕಾಯಿ", keywords: ["ladies finger", "lady finger", "bhindi", "okra", "ಬೆಂಡೆಕಾಯಿ", "బెండకాయ", "भिंडी"], image: IMG.ladiesFinger },
  { value: "Beetroot", label: "Beetroot", localName: "ಬೀಟ್‌ರೂಟ್", keywords: ["beetroot", "ಬೀಟ್‌ರೂಟ್", "బీట్‌రూట్", "चुकंदर"], image: IMG.beetroot },
  { value: "Raddish", label: "Radish", localName: "ಮೂಲಂಗಿ", keywords: ["raddish", "radish", "ಮೂಲಂಗಿ", "ముల్లంగి", "मूली"], image: IMG.radish },
  { value: "Garlic", label: "Garlic", localName: "ಬೆಳ್ಳುಳ್ಳಿ", keywords: ["garlic", "ಬೆಳ್ಳುಳ್ಳಿ", "వెల్లుల్లి", "लहसुन"], image: IMG.garlic },
  { value: "Ginger(Green)", label: "Ginger (Green)", localName: "ಹಸಿ ಶುಂಠಿ", keywords: ["ginger(green)", "green ginger", "ginger", "ಶುಂಠಿ", "అల్లం", "अदरक"], image: IMG.ginger },
  { value: "Cucumbar(Kheera)", label: "Cucumber", localName: "ಸೌತೆಕಾಯಿ", keywords: ["cucumbar(kheera)", "cucumber", "cucumbar", "kheera", "ಸೌತೆಕಾಯಿ", "దోసకాయ", "खीरा"], image: IMG.cucumber },
  { value: "Drumstick", label: "Drumstick", localName: "ನುಗ್ಗೆಕಾಯಿ", keywords: ["drumstick", "ನುಗ್ಗೆಕಾಯಿ", "మునగకాయ", "सहजन"], image: IMG.drumstick },
  { value: "Bitter gourd", label: "Bitter Gourd", localName: "ಹಾಗಲಕಾಯಿ", keywords: ["bitter gourd", "bittergourd", "ಹಾಗಲಕಾಯಿ", "కాకరకాయ", "करेला"], image: IMG.bitterGourd },
  { value: "Bottle gourd", label: "Bottle Gourd", localName: "ಸೋರೆಕಾಯಿ", keywords: ["bottle gourd", "bottlegourd", "ಸೋರೆಕಾಯಿ", "సొరకాయ", "लौकी"], image: IMG.bottleGourd },
  { value: "Ridgeguard(Tori)", label: "Ridge Gourd", localName: "ಹೀರೆಕಾಯಿ", keywords: ["ridgeguard(tori)", "ridge gourd", "ridgeguard", "ಹೀರೆಕಾಯಿ", "బీరకాయ", "तोरई"], image: IMG.ridgeGourd },
  { value: "Snakeguard", label: "Snake Gourd", localName: "ಪಡವಲಕಾಯಿ", keywords: ["snakeguard", "snake gourd", "ಪಡವಲಕಾಯಿ", "పొట్లకాయ"], image: IMG.ridgeGourd },
  { value: "Green Peas", label: "Green Peas", localName: "ಹಸಿ ಬಟಾಣಿ", keywords: ["green peas", "peas", "ಬಟಾಣಿ", "బఠానీ", "मटर"], image: IMG.peas },
  { value: "Peas Wet", label: "Peas (Wet)", localName: "ಹಸಿರು ಬಟಾಣಿ", keywords: ["peas wet", "ಹಸಿರು ಬಟಾಣಿ"], image: IMG.peas },
  { value: "Sweet Potato", label: "Sweet Potato", localName: "ಗೆಣಸು", keywords: ["sweet potato", "ಗೆಣಸು", "చిలగడదుంప", "शकरकंद"], image: IMG.sweetPotato },
  { value: "Sweet Pumpkin", label: "Sweet Pumpkin", localName: "ಸಿಹಿ ಕುಂಬಳಕಾಯಿ", keywords: ["sweet pumpkin", "pumpkin", "ಕುಂಬಳಕಾಯಿ", "గుమ్మడికాయ", "कद्दू"], image: IMG.pumpkin },
  { value: "Seemebadnekai", label: "Chow Chow (Seemebadnekai)", localName: "ಸೀಮೆ ಬದನೆಕಾಯಿ", keywords: ["seemebadnekai", "chow chow", "ಸೀಮೆ ಬದನೆಕಾಯಿ"], image: IMG.chowChow },
  { value: "Knool Khol", label: "Knol Khol (Kohlrabi)", localName: "ನವಿಲುಕೋಸು", keywords: ["knool khol", "knol khol", "kohlrabi", "ನವಿಲುಕೋಸು"], image: IMG.knolKhol },
  { value: "Thondekai", label: "Ivy Gourd (Thondekai)", localName: "ತೊಂಡೆಕಾಯಿ", keywords: ["thondekai", "ivy gourd", "ತೊಂಡೆಕಾಯಿ", "దొండకాయ"], image: IMG.gourdPod },
  { value: "Chapparad Avare", label: "Chapparad Avare", localName: "ಚಪ್ಪರದ ಅವರೆ", keywords: ["chapparad avare", "ಚಪ್ಪರದ ಅವರೆ"], image: IMG.gourdPod },
  { value: "Green Avare(W)", label: "Green Avare", localName: "ಹಸಿ ಅವರೆಕಾಯಿ", keywords: ["green avare(w)", "green avare", "avare", "ಅವರೆಕಾಯಿ"], image: IMG.gourdPod },
  { value: "Cowpea(Veg)", label: "Cowpea (Vegetable)", localName: "ಅಲಸಂದೆ ಕಾಯಿ", keywords: ["cowpea(veg)", "cowpea veg", "ಅಲಸಂದೆ ಕಾಯಿ"], image: IMG.beans },
  { value: "Thogrikai", label: "Green Pigeon Pea (Thogrikai)", localName: "ತೊಗರಿಕಾಯಿ", keywords: ["thogrikai", "ತೊಗರಿಕಾಯಿ"], image: IMG.peas },
  { value: "Elephant Yam(Suran)/Amorphophallus", label: "Elephant Yam", localName: "ಸುವರ್ಣಗೆಡ್ಡೆ", keywords: ["elephant yam", "suran", "ಸುವರ್ಣಗೆಡ್ಡೆ"], image: IMG.yam },
  { value: "Banana - Green", label: "Raw Banana", localName: "ಬಾಳೆಕಾಯಿ", keywords: ["banana - green", "raw banana", "plantain", "ಬಾಳೆಕಾಯಿ"], image: IMG.rawBanana },

  // Staples & commercial crops
  { value: "Ragi(Finger Millet)", label: "Ragi (Finger Millet)", localName: "ರಾಗಿ", keywords: ["ragi", "finger millet", "ರಾಗಿ", "రాగి", "रागी"], image: IMG.ragi },
  { value: "Paddy(Common)", label: "Paddy", localName: "ಭತ್ತ", keywords: ["paddy", "rice", "ಭತ್ತ", "వరి", "धान"], image: IMG.paddy },
  { value: "Maize", label: "Maize", localName: "ಮೆಕ್ಕೆಜೋಳ", keywords: ["maize", "corn", "ಮೆಕ್ಕೆಜೋಳ", "మొక్కజొన్న", "मक्का"], image: IMG.maize },
  { value: "Groundnut", label: "Groundnut", localName: "ಕಡಲೆಕಾಯಿ", keywords: ["groundnut", "peanut", "ಕಡಲೆಕಾಯಿ", "వేరుశెనగ", "मूंगफली"], image: IMG.groundnut },
  { value: "Cotton", label: "Cotton", localName: "ಹತ್ತಿ", keywords: ["cotton", "ಹತ್ತಿ", "పత్తి", "कपास"], image: IMG.cotton },
  { value: "Coconut", label: "Coconut", localName: "ತೆಂಗಿನಕಾಯಿ", keywords: ["coconut", "ತೆಂಗಿನಕಾಯಿ", "కొబ్బరి", "नारियल"], image: IMG.coconut },
  { value: "Arecanut(Betelnut/Supari)", label: "Arecanut", localName: "ಅಡಿಕೆ", keywords: ["arecanut", "betelnut", "supari", "ಅಡಿಕೆ", "వక్క", "सुपारी"], image: IMG.arecanut },
  { value: "Turmeric", label: "Turmeric", localName: "ಅರಿಶಿನ", keywords: ["turmeric", "ಅರಿಶಿನ", "పసుపు", "हल्दी"], image: IMG.turmeric },

  // Flowers
  { value: "Jasmine", label: "Jasmine (Mallige)", localName: "ಮಲ್ಲಿಗೆ", keywords: ["jasmine", "mallige", "mogra", "jathimalli", "ಮಲ್ಲಿಗೆ", "మల్లె", "चमेली", "मोगरा"], image: IMG.flowers },
  { value: "Kakada", label: "Kakada", localName: "ಕಾಕಡ", keywords: ["kakada", "wild jasmine", "ಕಾಕಡ", "కాకడ"], image: IMG.flowers },
  { value: "Marigold(Calcutta)", label: "Marigold (Calcutta)", localName: "ಚೆಂಡು ಹೂವು", keywords: ["marigold(calcutta)", "marigold", "genda", "ಚೆಂಡು ಹೂವು", "బంతి", "गेंदा"], image: IMG.flowers },
  { value: "Marigold(loose)", label: "Marigold (Loose)", localName: "ಚೆಂಡು ಹೂವು (ಲೂಸ್)", keywords: ["marigold(loose)", "marigold loose", "loose marigold"], image: IMG.flowers },
  { value: "Rose(Loose)", label: "Rose (Loose)", localName: "ಗುಲಾಬಿ", keywords: ["rose(loose)", "loose rose", "rose", "gulab", "ಗುಲಾಬಿ", "గులాబీ", "गुलाब"], image: IMG.flowers },
  { value: "Rose(Local)", label: "Rose (Local)", localName: "ಗುಲಾಬಿ (ಲೋಕಲ್)", keywords: ["rose(local)", "local rose"], image: IMG.flowers },
  { value: "Chrysanthemum", label: "Chrysanthemum (Sevanti)", localName: "ಸೇವಂತಿಗೆ", keywords: ["chrysanthemum", "shevanti", "sevanti", "guldaudi", "ಸೇವಂತಿಗೆ", "చేమంతి", "गुलदाउदी"], image: IMG.flowers },
  { value: "Chrysanthemum(Loose)", label: "Chrysanthemum (Loose)", localName: "ಸೇವಂತಿಗೆ (ಲೂಸ್)", keywords: ["chrysanthemum(loose)", "chrysanthemum loose"], image: IMG.flowers },
  { value: "Tube Rose(Loose)", label: "Tube Rose (Loose)", localName: "ಸುಗಂಧರಾಜ", keywords: ["tube rose(loose)", "tube rose", "tuberose", "rajnigandha", "ಸುಗಂಧರಾಜ", "సంపంగి", "रजनीगंधा"], image: IMG.flowers },
  { value: "Tube Rose(Single)", label: "Tube Rose (Single)", localName: "ಸುಗಂಧರಾಜ (ಸಿಂಗಲ್)", keywords: ["tube rose(single)", "tuberose single"], image: IMG.flowers },
  { value: "Tube Rose(Double)", label: "Tube Rose (Double)", localName: "ಸುಗಂಧರಾಜ (ಡಬಲ್)", keywords: ["tube rose(double)", "tuberose double"], image: IMG.flowers },
  { value: "Crossandra", label: "Crossandra (Kanakambara)", localName: "ಕನಕಾಂಬರ", keywords: ["crossandra", "kanakambara", "ಕನಕಾಂಬರ", "కనకాంబరం"], image: IMG.flowers },
  { value: "Lotus", label: "Lotus", localName: "ಕಮಲ", keywords: ["lotus", "kamal", "ಕಮಲ", "తామర", "कमल"], image: IMG.flowers },
  { value: "Aster", label: "Aster", localName: "ಆಸ್ಟರ್ ಹೂವು", keywords: ["aster", "ಆಸ್ಟರ್"], image: IMG.flowers },
  { value: "Gerbera", label: "Gerbera", localName: "ಜರ್ಬೆರಾ", keywords: ["gerbera", "ಜರ್ಬೆರಾ"], image: IMG.flowers },
  { value: "Carnation", label: "Carnation", localName: "ಕಾರ್ನೇಷನ್", keywords: ["carnation", "ಕಾರ್ನೇಷನ್"], image: IMG.flowers },
  { value: "Gladiolus", label: "Gladiolus", localName: "ಗ್ಲಾಡಿಯೋಲಸ್", keywords: ["gladiolus", "ಗ್ಲಾಡಿಯೋಲಸ್"], image: IMG.flowers },
  { value: "Lily", label: "Lily", localName: "ಲಿಲ್ಲಿ ಹೂವು", keywords: ["lily", "ಲಿಲ್ಲಿ"], image: IMG.flowers },
  { value: "Hibiscus", label: "Hibiscus", localName: "ದಾಸವಾಳ", keywords: ["hibiscus", "dasavala", "ದಾಸವಾಳ", "మందార", "गुड़हल"], image: IMG.flowers },
];

export function findCropOption(commodityName: string | null | undefined): CropOption | undefined {
  const normalized = commodityName?.trim().toLowerCase();
  if (!normalized) return undefined;

  const exact = CROP_OPTIONS.find(
    (item) => item.value.toLowerCase() === normalized || item.label.toLowerCase() === normalized,
  );
  if (exact) return exact;

  let bestMatch: { option: CropOption; length: number } | undefined;
  for (const option of CROP_OPTIONS) {
    for (const kw of option.keywords) {
      if (normalized.includes(kw) && (!bestMatch || kw.length > bestMatch.length)) {
        bestMatch = { option, length: kw.length };
      }
    }
  }
  return bestMatch?.option;
}

export function getCropImage(commodityName: string | null | undefined): ImageSourcePropType {
  return findCropOption(commodityName)?.image ?? ALL_CROPS_IMAGE;
}
