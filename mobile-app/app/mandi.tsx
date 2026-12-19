import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Linking from "expo-linking";
import { Link } from "expo-router";
import { ALL_CROPS_IMAGE, CROP_OPTIONS, findCropOption, getCropImage, type CropOption } from "../constants/crops";
import { fetchMarketRates, type MarketRate, type MarketRatesResult } from "../services/api";

const QUANTITY_PRESETS = [
  { kg: 1, label: "1 kg" },
  { kg: 10, label: "10 kg" },
  { kg: 20, label: "20 kg" },
  { kg: 40, label: "40 kg" },
  { kg: 50, label: "50 kg" },
  { kg: 100, label: "100 kg (1 Qtl)" },
];

function formatPrice(value: MarketRate["modal_price"]) {
  if (value === null || value === undefined || value === "") return "—";
  const price = Number(value);
  if (!Number.isFinite(price)) return "—";
  return `₹${price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatUnit(kg: number) {
  return `${kg} kg`;
}

export default function MandiScreen() {
  const [commodity, setCommodity] = useState("");
  const [district, setDistrict] = useState("");
  const [quantityKg, setQuantityKg] = useState(100);
  const [customQtyText, setCustomQtyText] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [cropSearch, setCropSearch] = useState("");
  const [result, setResult] = useState<MarketRatesResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const selectedCrop = useMemo(() => findCropOption(commodity), [commodity]);

  const filteredCrops = useMemo(() => {
    const query = cropSearch.trim().toLowerCase();
    if (!query) return CROP_OPTIONS;
    return CROP_OPTIONS.filter(
      (crop) =>
        crop.label.toLowerCase().includes(query) ||
        crop.value.toLowerCase().includes(query) ||
        crop.localName.toLowerCase().includes(query) ||
        crop.keywords.some((kw) => kw.includes(query)),
    );
  }, [cropSearch]);

  function resolveEffectiveQuantityKg(): number {
    const trimmed = customQtyText.trim();
    if (!trimmed) return quantityKg;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 10000) {
      return parsed;
    }
    return quantityKg;
  }

  async function searchRates(
    nextCommodity = commodity,
    nextDistrict = district,
    nextQuantityKg = resolveEffectiveQuantityKg(),
  ) {
    if (nextQuantityKg !== quantityKg) {
      setQuantityKg(nextQuantityKg);
    }
    setLoading(true);
    setError("");
    try {
      setResult(await fetchMarketRates(nextCommodity, nextDistrict, nextQuantityKg));
    } catch (requestError) {
      setResult(null);
      setError(requestError instanceof Error ? requestError.message : "Could not load market rates.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void searchRates("", "", 100);
  }, []);

  function selectAllCrops() {
    setCommodity("");
    setCropSearch("");
    setDropdownOpen(false);
    void searchRates("", district, resolveEffectiveQuantityKg());
  }

  function selectCrop(option: CropOption) {
    setCommodity(option.value);
    setCropSearch("");
    setDropdownOpen(false);
    void searchRates(option.value, district, resolveEffectiveQuantityKg());
  }

  function selectCustomCrop() {
    const custom = cropSearch.trim();
    if (!custom) return;
    setCommodity(custom);
    setCropSearch("");
    setDropdownOpen(false);
    void searchRates(custom, district, resolveEffectiveQuantityKg());
  }

  function selectPresetQuantity(kg: number) {
    setCustomQtyText("");
    setQuantityKg(kg);
    void searchRates(commodity, district, kg);
  }

  function applyCustomQuantity() {
    const trimmed = customQtyText.trim();
    if (!trimmed) return;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10000) {
      setError("Enter a valid quantity between 0.1 and 10,000 kg.");
      return;
    }
    setQuantityKg(parsed);
    void searchRates(commodity, district, parsed);
  }

  const triggerLabel = selectedCrop?.label ?? (commodity.trim() ? commodity.trim() : "All Karnataka crops");
  const triggerSub = selectedCrop?.localName ?? (commodity.trim() ? "Custom crop filter" : "Tap to choose or search a crop");
  const triggerImage = commodity.trim() ? getCropImage(commodity) : ALL_CROPS_IMAGE;
  const trimmedSearch = cropSearch.trim();
  const hasExactMatch = filteredCrops.some(
    (crop) =>
      crop.label.toLowerCase() === trimmedSearch.toLowerCase() ||
      crop.value.toLowerCase() === trimmedSearch.toLowerCase(),
  );
  const activeUnit = result ? formatUnit(result.quantity_kg) : formatUnit(quantityKg);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <Link href="/" asChild>
          <Pressable style={styles.back}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </Link>
        <View>
          <Text style={styles.headerTitle}>Karnataka mandi</Text>
          <Text style={styles.headerSub}>Daily prices · Agmarknet</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>LIVE MARKET DATA</Text>
        <Text style={styles.title}>Find a crop price</Text>
        <Text style={styles.intro}>
          Pick a crop and quantity to see prices per {activeUnit} (calculated from Agmarknet 100 kg quintal rates).
        </Text>

        <View style={styles.filters}>
          <Text style={styles.fieldLabel}>CROP</Text>
          <Pressable
            onPress={() => setDropdownOpen((open) => !open)}
            style={({ pressed }) => [styles.dropdownTrigger, dropdownOpen && styles.dropdownTriggerActive, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Select crop dropdown"
          >
            <Image source={triggerImage} style={styles.triggerImage} />
            <View style={styles.triggerCopy}>
              <Text style={styles.triggerTitle} numberOfLines={1}>{triggerLabel}</Text>
              <Text style={styles.triggerSub} numberOfLines={1}>{triggerSub}</Text>
            </View>
            <Text style={styles.chevron}>{dropdownOpen ? "▴" : "▾"}</Text>
          </Pressable>

          {dropdownOpen && (
            <View style={styles.dropdownPanel}>
              <TextInput
                value={cropSearch}
                onChangeText={setCropSearch}
                placeholder="Search crop (e.g. Tomato, Brinjal, Ragi)..."
                placeholderTextColor="#829086"
                style={styles.dropdownSearch}
                returnKeyType="search"
                onSubmitEditing={selectCustomCrop}
                accessibilityLabel="Search crop in dropdown"
              />

              <ScrollView style={styles.dropdownList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {!trimmedSearch && (
                  <Pressable
                    onPress={selectAllCrops}
                    style={({ pressed }) => [
                      styles.dropdownItem,
                      !commodity.trim() && styles.dropdownItemSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Image source={ALL_CROPS_IMAGE} style={styles.optionImage} />
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionTitle}>All Karnataka crops</Text>
                      <Text style={styles.optionSub}>Browse latest mandi arrivals</Text>
                    </View>
                    {!commodity.trim() && <Text style={styles.selectedMark}>✓</Text>}
                  </Pressable>
                )}

                {filteredCrops.map((crop) => {
                  const active = commodity.trim().toLowerCase() === crop.value.toLowerCase();
                  return (
                    <Pressable
                      key={crop.value}
                      onPress={() => selectCrop(crop)}
                      style={({ pressed }) => [
                        styles.dropdownItem,
                        active && styles.dropdownItemSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Image source={crop.image} style={styles.optionImage} />
                      <View style={styles.optionCopy}>
                        <Text style={styles.optionTitle}>{crop.label}</Text>
                        <Text style={styles.optionSub}>{crop.localName}</Text>
                      </View>
                      {active && <Text style={styles.selectedMark}>✓</Text>}
                    </Pressable>
                  );
                })}

                {!!trimmedSearch && !hasExactMatch && (
                  <Pressable
                    onPress={selectCustomCrop}
                    style={({ pressed }) => [styles.dropdownItem, styles.customOption, pressed && styles.pressed]}
                  >
                    <Image source={ALL_CROPS_IMAGE} style={styles.optionImage} />
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionTitle}>Search “{trimmedSearch}”</Text>
                      <Text style={styles.optionSub}>Look up this crop in Agmarknet</Text>
                    </View>
                    <Text style={styles.customAction}>GO ›</Text>
                  </Pressable>
                )}
              </ScrollView>
            </View>
          )}

          <Text style={styles.fieldLabel}>QUANTITY (KG)</Text>
          <View style={styles.qtyGrid}>
            {QUANTITY_PRESETS.map((preset) => {
              const selected = !customQtyText.trim() && quantityKg === preset.kg;
              return (
                <Pressable
                  key={preset.kg}
                  onPress={() => selectPresetQuantity(preset.kg)}
                  style={({ pressed }) => [styles.qtyChip, selected && styles.qtyChipSelected, pressed && styles.pressed]}
                >
                  <Text style={[styles.qtyChipText, selected && styles.qtyChipTextSelected]}>{preset.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.customQtyRow}>
            <TextInput
              value={customQtyText}
              onChangeText={(text) => setCustomQtyText(text.replace(/[^0-9.]/g, ""))}
              placeholder="Custom kg (e.g. 5, 25, 40)"
              placeholderTextColor="#829086"
              keyboardType="decimal-pad"
              style={[styles.input, styles.customQtyInput]}
              returnKeyType="done"
              onSubmitEditing={applyCustomQuantity}
              accessibilityLabel="Custom quantity in kilograms"
            />
            <Pressable
              onPress={applyCustomQuantity}
              disabled={!customQtyText.trim() || loading}
              style={({ pressed }) => [
                styles.applyQtyButton,
                (!customQtyText.trim() || loading) && styles.applyQtyDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.applyQtyText}>Apply kg</Text>
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>DISTRICT (OPTIONAL)</Text>
          <TextInput
            value={district}
            onChangeText={setDistrict}
            placeholder="e.g. Mysuru, Kolar, Shivamogga"
            placeholderTextColor="#829086"
            style={styles.input}
            returnKeyType="search"
            onSubmitEditing={() => void searchRates()}
            accessibilityLabel="District name"
          />

          <Pressable
            onPress={() => void searchRates()}
            disabled={loading}
            style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}
          >
            <Text style={styles.searchText}>{loading ? "Searching..." : `Search rates (per ${formatUnit(resolveEffectiveQuantityKg())})`}</Text>
          </Pressable>
        </View>

        {loading && (
          <View style={styles.loading}>
            <ActivityIndicator color="#1f5738" />
            <Text style={styles.muted}>Getting latest arrivals...</Text>
          </View>
        )}

        {!!error && (
          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>{error.includes("DATA_GOV_IN_API_KEY") ? "Market feed needs setup" : "Rates unavailable"}</Text>
            <Text style={styles.messageBody}>{error}</Text>
          </View>
        )}

        {result && result.records.length === 0 && !loading && (
          <Text style={styles.empty}>No matching market records were returned. Try another crop or clear the district filter.</Text>
        )}

        {result?.records.map((rate, index) => {
          const matched = findCropOption(rate.commodity);
          return (
            <View key={`${rate.market}-${rate.commodity}-${rate.arrival_date}-${index}`} style={styles.rateRow}>
              <View style={styles.rateHeader}>
                <Image source={getCropImage(rate.commodity)} style={styles.rateImage} />
                <View style={styles.cropCopy}>
                  <Text style={styles.crop}>{rate.commodity ?? "Crop"}</Text>
                  {!!matched?.localName && <Text style={styles.cropLocal}>{matched.localName}</Text>}
                  <Text style={styles.marketName}>{[rate.market, rate.district].filter(Boolean).join(" · ") || "Karnataka market"}</Text>
                </View>
                <View style={styles.priceBadge}>
                  <Text style={styles.modalPrice}>{formatPrice(rate.modal_price)}</Text>
                  <Text style={styles.priceUnit}>/ {activeUnit}</Text>
                </View>
              </View>
              <View style={styles.priceLine}>
                <Text style={styles.priceLabel}>MIN {formatPrice(rate.min_price)}/{activeUnit}</Text>
                <Text style={styles.priceLabel}>MAX {formatPrice(rate.max_price)}/{activeUnit}</Text>
                <Text style={styles.date}>{rate.arrival_date ?? "Date unavailable"}</Text>
              </View>
              {result.quantity_kg !== 100 && rate.quintal_modal_price != null && (
                <Text style={styles.baseNote}>Agmarknet base: {formatPrice(rate.quintal_modal_price)} / 100 kg (1 quintal)</Text>
              )}
              {!!rate.variety && <Text style={styles.variety}>Variety: {rate.variety}</Text>}
            </View>
          );
        })}

        {result && (
          <View style={styles.sourceRow}>
            <Text style={styles.sourceText}>Source: {result.source}</Text>
            <Pressable onPress={() => void Linking.openURL(result.source_url)} accessibilityRole="link">
              <Text style={styles.sourceLink}>Open source</Text>
            </Pressable>
          </View>
        )}
        <Text style={styles.disclaimer}>Rates reflect reported market arrivals per quintal scaled to your chosen quantity and may vary at point of sale.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f6f7ef" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 15, backgroundColor: "#fffefa", borderBottomWidth: 1, borderColor: "#e6e8df" },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#edf0e7", alignItems: "center", justifyContent: "center" },
  backText: { color: "#28563a", fontSize: 30, lineHeight: 32 },
  headerTitle: { color: "#1e3c2a", fontSize: 18, fontWeight: "800" },
  headerSub: { color: "#788378", fontSize: 11, marginTop: 3 },
  content: { padding: 18, paddingBottom: 32, gap: 12 },
  eyebrow: { color: "#8a6c34", fontSize: 10, fontWeight: "800", letterSpacing: 1.1, marginTop: 8 },
  title: { color: "#183b29", fontSize: 28, lineHeight: 34, fontWeight: "800" },
  intro: { color: "#68766b", fontSize: 14, lineHeight: 21, marginBottom: 5 },
  filters: { gap: 9, padding: 14, backgroundColor: "#fffefa", borderWidth: 1, borderColor: "#e4e6d9", borderRadius: 10 },
  fieldLabel: { color: "#68766b", fontSize: 10, fontWeight: "800", letterSpacing: 0.9, marginTop: 2 },
  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#dfe3d8",
    backgroundColor: "#fbfcf8",
  },
  dropdownTriggerActive: { borderColor: "#1f5738", backgroundColor: "#f7faf3" },
  triggerImage: { width: 44, height: 44, borderRadius: 8, backgroundColor: "#f6f7ef" },
  triggerCopy: { flex: 1 },
  triggerTitle: { color: "#183b29", fontSize: 15, fontWeight: "800" },
  triggerSub: { color: "#6d7d70", fontSize: 12, marginTop: 2 },
  chevron: { color: "#28563a", fontSize: 18, fontWeight: "800", paddingHorizontal: 6 },
  dropdownPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d5ddd0",
    backgroundColor: "#ffffff",
    overflow: "hidden",
  },
  dropdownSearch: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: "#eaede4",
    color: "#203c2a",
    fontSize: 14,
    backgroundColor: "#fbfcf8",
  },
  dropdownList: { maxHeight: 272 },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderColor: "#f1f3eb",
  },
  dropdownItemSelected: { backgroundColor: "#edf3e8" },
  customOption: { backgroundColor: "#f9f6ec" },
  optionImage: { width: 40, height: 40, borderRadius: 8, backgroundColor: "#f6f7ef" },
  optionCopy: { flex: 1 },
  optionTitle: { color: "#203c2a", fontSize: 14, fontWeight: "700" },
  optionSub: { color: "#718075", fontSize: 12, marginTop: 1 },
  selectedMark: { color: "#1f5738", fontSize: 16, fontWeight: "800", paddingHorizontal: 4 },
  customAction: { color: "#8a6c34", fontSize: 12, fontWeight: "800", paddingHorizontal: 4 },
  qtyGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  qtyChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#dfe3d8",
    backgroundColor: "#fbfcf8",
  },
  qtyChipSelected: { borderColor: "#1f5738", backgroundColor: "#1f5738" },
  qtyChipText: { color: "#3d5442", fontSize: 12, fontWeight: "700" },
  qtyChipTextSelected: { color: "#fffefa" },
  customQtyRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  customQtyInput: { flex: 1 },
  applyQtyButton: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: "#edf3e8",
    borderWidth: 1,
    borderColor: "#c8d8c2",
    alignItems: "center",
    justifyContent: "center",
  },
  applyQtyDisabled: { opacity: 0.5 },
  applyQtyText: { color: "#1f5738", fontSize: 13, fontWeight: "800" },
  input: { minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: "#dfe3d8", backgroundColor: "#fbfcf8", paddingHorizontal: 12, color: "#203c2a", fontSize: 14 },
  searchButton: { minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: "#1f5738", marginTop: 4 },
  searchText: { color: "#fffefa", fontSize: 14, fontWeight: "800" },
  pressed: { opacity: 0.82 },
  loading: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 12 },
  muted: { color: "#68766b", fontSize: 13 },
  messageBox: { padding: 16, borderRadius: 8, backgroundColor: "#f4ecda", borderLeftWidth: 3, borderLeftColor: "#c08c32" },
  messageTitle: { color: "#5c4927", fontSize: 15, fontWeight: "800", marginBottom: 5 },
  messageBody: { color: "#685a3c", fontSize: 13, lineHeight: 19 },
  empty: { color: "#68766b", fontSize: 13, lineHeight: 19, padding: 13 },
  rateRow: { padding: 15, borderRadius: 10, backgroundColor: "#fffefa", borderWidth: 1, borderColor: "#e4e6d9" },
  rateHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  rateImage: { width: 48, height: 48, borderRadius: 10, backgroundColor: "#f6f7ef", borderWidth: 1, borderColor: "#e9eadf" },
  cropCopy: { flex: 1 },
  crop: { color: "#203c2a", fontSize: 16, fontWeight: "800" },
  cropLocal: { color: "#68766b", fontSize: 12, marginTop: 1 },
  marketName: { color: "#718075", fontSize: 12, marginTop: 2 },
  priceBadge: { alignItems: "flex-end" },
  modalPrice: { color: "#1f5738", fontSize: 20, fontWeight: "800" },
  priceUnit: { color: "#5c6e5f", fontSize: 11, fontWeight: "700", marginTop: 1 },
  priceLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 13, paddingTop: 10, borderTopWidth: 1, borderColor: "#e9eadf" },
  priceLabel: { color: "#5c6e5f", fontSize: 10, fontWeight: "800" },
  date: { color: "#8a6c34", fontSize: 10 },
  baseNote: { color: "#526657", fontSize: 11, marginTop: 7, fontWeight: "600" },
  variety: { color: "#718075", fontSize: 11, marginTop: 5 },
  sourceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  sourceText: { color: "#718075", fontSize: 11 },
  sourceLink: { color: "#28563a", fontSize: 11, fontWeight: "700" },
  disclaimer: { color: "#818d83", fontSize: 10, lineHeight: 15, marginTop: 7 },
});
