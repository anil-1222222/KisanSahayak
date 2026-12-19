import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Location from "expo-location";
import { Link } from "expo-router";
import { fetchWeather } from "../services/api";

export default function HomeScreen() {
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [weather, setWeather] = useState<Awaited<ReturnType<typeof fetchWeather>> | null>(null);

  async function loadLocalWeather() {
    setWeatherLoading(true);
    setWeatherError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setWeatherError("Location permission is needed to show weather near you.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setWeather(await fetchWeather(position.coords.latitude, position.coords.longitude));
    } catch (requestError) {
      setWeatherError(requestError instanceof Error ? requestError.message : "Could not load local weather.");
    } finally {
      setWeatherLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.topline}>
        <View>
          <Text style={styles.greeting}>Namaskara, Anil</Text>
          <Text style={styles.brand}>ಕಿಸಾನ್ ಸಹಾಯಕ</Text>
        </View>
        <View style={styles.location}><View style={styles.dot} /><Text style={styles.locationText}>Karnataka</Text></View>
      </View>
      <Text style={styles.eyebrow}>YOUR FARM, WITH YOU</Text>
      <Text style={styles.title}>What do you{ "\n" }need today?</Text>

      <Link href="/chat" asChild>
        <Pressable style={({ pressed }) => [styles.speak, pressed && styles.pressed]}>
          <View style={styles.speakIcon}><Text style={styles.iconText}>●</Text></View>
          <View style={styles.actionCopy}>
            <Text style={styles.speakTitle}>Ask Sahayak</Text>
            <Text style={styles.speakCaption}>Ask by voice, text, or crop photo</Text>
          </View>
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </Link>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Market watch</Text>
        <Text style={styles.today}>TODAY</Text>
      </View>
      <Link href="/mandi" asChild>
        <Pressable style={({ pressed }) => [styles.market, pressed && styles.pressed]}>
          <View style={styles.marketTop}>
            <View>
              <Text style={styles.marketName}>Mandi rates</Text>
              <Text style={styles.marketPlace}>Agmarknet daily arrivals</Text>
            </View>
            <Text style={styles.marketLink}>VIEW</Text>
          </View>
          <View style={styles.marketDivider} />
          <Text style={styles.marketNote}>Search current crop prices by commodity and district.</Text>
        </Pressable>
      </Link>

      <Pressable onPress={loadLocalWeather} disabled={weatherLoading} style={({ pressed }) => [styles.weather, pressed && styles.pressed]}>
        <View style={styles.weatherHeader}>
          <View style={styles.actionCopy}>
            <Text style={styles.weatherTitle}>Weather near you</Text>
            <Text style={styles.weatherSource}>Open-Meteo · your current location</Text>
          </View>
          <Text style={styles.weatherAction}>{weatherLoading ? "LOADING" : weather ? `${Math.round(Number(weather.current.temperature_2m))}°C` : "CHECK"}</Text>
        </View>
        {weather ? (
          <Text style={styles.weatherDetails}>
            Humidity {weather.current.relative_humidity_2m}% · Rain {weather.current.precipitation} mm · Wind {weather.current.wind_speed_10m} km/h
          </Text>
        ) : (
          <Text style={styles.weatherDetails}>{weatherError || "Tap to fetch local conditions."}</Text>
        )}
      </Pressable>

      <View style={styles.footer}>
        <Text style={styles.footerMark}>KS</Text>
        <Text style={styles.footerText}>Helpful answers. Verified sources.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 36, backgroundColor: "#f6f7ef", flexGrow: 1 },
  topline: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 39 },
  brand: { color: "#1c482f", fontSize: 17, fontWeight: "800" },
  greeting: { color: "#69816c", fontSize: 12, fontWeight: "700", marginBottom: 3 },
  location: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#e8eee1", paddingHorizontal: 11, paddingVertical: 8, borderRadius: 20 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#d28825" },
  locationText: { color: "#3e5a44", fontSize: 12, fontWeight: "700" },
  eyebrow: { color: "#69816c", fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 8 },
  title: { color: "#183b29", fontSize: 34, lineHeight: 39, fontWeight: "800", marginBottom: 25 },
  speak: { minHeight: 106, padding: 18, borderRadius: 8, backgroundColor: "#1f5738", flexDirection: "row", alignItems: "center", marginBottom: 32 },
  speakIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#d6a649", alignItems: "center", justifyContent: "center", marginRight: 14 },
  iconText: { fontSize: 22, color: "#173a28" },
  actionCopy: { flex: 1 },
  speakTitle: { color: "#fffdf4", fontSize: 19, fontWeight: "800", marginBottom: 5 },
  speakCaption: { color: "#d5e0d4", fontSize: 12 },
  arrow: { fontSize: 30, color: "#fffdf4", marginLeft: 8 },
  pressed: { opacity: 0.82 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { color: "#203c2a", fontSize: 19, fontWeight: "800" },
  today: { color: "#8a6c34", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  market: { padding: 17, borderRadius: 8, backgroundColor: "#fffefa", borderWidth: 1, borderColor: "#e4e6d9" },
  marketTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  marketName: { color: "#203c2a", fontSize: 16, fontWeight: "800", marginBottom: 4 },
  marketPlace: { color: "#718075", fontSize: 12 },
  marketLink: { color: "#28563a", fontSize: 10, fontWeight: "800" },
  marketDivider: { height: 1, backgroundColor: "#e9eadf", marginVertical: 14 },
  marketNote: { color: "#69776c", fontSize: 13, lineHeight: 19 },
  weather: { padding: 16, borderRadius: 8, backgroundColor: "#edf1e8", borderWidth: 1, borderColor: "#dce4d8" },
  weatherHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  weatherTitle: { color: "#203c2a", fontSize: 15, fontWeight: "800", marginBottom: 4 },
  weatherSource: { color: "#718075", fontSize: 11 },
  weatherAction: { color: "#28563a", fontSize: 11, fontWeight: "800" },
  weatherDetails: { color: "#526657", fontSize: 12, marginTop: 12, lineHeight: 18 },
  footer: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: "auto", paddingTop: 33 },
  footerMark: { color: "#fff", fontSize: 10, fontWeight: "800", overflow: "hidden", textAlign: "center", textAlignVertical: "center", width: 25, height: 25, borderRadius: 13, backgroundColor: "#527258" },
  footerText: { color: "#748075", fontSize: 12 },
});
