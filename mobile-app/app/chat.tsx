import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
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
import * as ImagePicker from "expo-image-picker";
import { Link } from "expo-router";
import {
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type AudioPlayer,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import * as Speech from "expo-speech";
import {
  askAssistant,
  diagnoseCrop,
  synthesizeSpeechAudio,
  transcribeSpeech,
  type AssistantLanguage,
} from "../services/api";
import { clearExchanges, loadChatMessages, saveChatMessages } from "../services/cache";

type Message = {
  role: "farmer" | "assistant";
  text: string;
  note?: string;
  language?: AssistantLanguage;
  imageUri?: string;
  sources?: string[];
};

const SPEECH_LOCALES: Record<AssistantLanguage, string> = {
  kn: "kn-IN",
  hi: "hi-IN",
  te: "te-IN",
  en: "en-IN",
};

const RESPONSE_NOTES: Record<string, string> = {
  answered_with_market_data: "AGMARKNET · LIVE DATA",
  answered_with_rag: "VERIFIED DOCS · RAG",
  analyzed_with_rag: "CROP SCAN · VERIFIED DOCS",
  analyzed: "CROP SCAN · PHOTO ANALYSIS",
  answered: "AI RESPONSE · VERIFY IMPORTANT ADVICE",
  agent_not_configured: "AI AGENT NOT CONFIGURED",
  agent_unavailable: "AI SERVICE UNAVAILABLE",
  market_provider_not_configured: "MARKET FEED NOT CONFIGURED",
  market_provider_unavailable: "MARKET FEED UNAVAILABLE",
  market_commodity_needed: "SPECIFY A CROP",
  market_data_empty: "NO MARKET RECORDS FOUND",
  needs_expert_review: "ASK AN AGRICULTURAL OFFICER",
  guardrail_blocked: "SAFETY GUARDRAIL",
};

function formatDuration(millis: number): string {
  const totalSeconds = Math.max(0, Math.floor(millis / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export default function ChatScreen() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [language, setLanguage] = useState<AssistantLanguage>("kn");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [loadingSpeechIndex, setLoadingSpeechIndex] = useState<number | null>(null);

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const webAudioRef = useRef<{ stop: () => void } | null>(null);
  const playbackTokenRef = useRef(0);
  const hydratedRef = useRef(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const isRecording = recorderState.isRecording;

  useEffect(() => {
    let active = true;
    loadChatMessages()
      .then((saved) => {
        if (!active) return;
        if (saved.length > 0) {
          setMessages((current) => (current.length === 0 ? saved : current));
        }
      })
      .catch(() => {
        // Ignore cache read failures (e.g., unsupported platform storage)
      })
      .finally(() => {
        if (active) {
          hydratedRef.current = true;
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (messages.length === 0) return;
    saveChatMessages(messages).catch(() => {
      // Ignore cache write failures
    });
  }, [messages]);

  useEffect(() => {
    return () => {
      playbackTokenRef.current += 1;
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch {
          // Ignore cleanup errors
        }
        playerRef.current = null;
      }
      if (webAudioRef.current) {
        webAudioRef.current.stop();
        webAudioRef.current = null;
      }
      Speech.stop().catch(() => {});
    };
  }, []);

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, sending, transcribing]);

  const languages: { code: AssistantLanguage; label: string }[] = [
    { code: "kn", label: "ಕನ್ನಡ" },
    { code: "hi", label: "हिन्दी" },
    { code: "te", label: "తెలుగు" },
    { code: "en", label: "English" },
  ];

  async function stopSpeaking() {
    playbackTokenRef.current += 1;
    setSpeakingIndex(null);
    setLoadingSpeechIndex(null);

    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.remove();
      } catch {
        // Ignore stop errors
      }
      playerRef.current = null;
    }

    if (webAudioRef.current) {
      webAudioRef.current.stop();
      webAudioRef.current = null;
    }

    try {
      await Speech.stop();
    } catch {
      // Ignore speech stop errors
    }
  }

  function speakWithDeviceFallback(text: string, index: number, lang: AssistantLanguage, token: number) {
    if (playbackTokenRef.current !== token) return;
    setLoadingSpeechIndex(null);
    setSpeakingIndex(index);
    Speech.speak(text, {
      language: SPEECH_LOCALES[lang],
      rate: 0.95,
      onDone: () => {
        if (playbackTokenRef.current === token) {
          setSpeakingIndex(null);
        }
      },
      onStopped: () => {
        if (playbackTokenRef.current === token) {
          setSpeakingIndex(null);
        }
      },
      onError: () => {
        if (playbackTokenRef.current === token) {
          setSpeakingIndex(null);
          setVoiceError("Could not play audio on this device.");
        }
      },
    });
  }

  async function speakMessage(text: string, index: number, lang: AssistantLanguage = language) {
    if (speakingIndex === index || loadingSpeechIndex === index) {
      await stopSpeaking();
      return;
    }

    await stopSpeaking();
    setVoiceError(null);
    const token = playbackTokenRef.current;
    setLoadingSpeechIndex(index);

    try {
      const audioBuffer = await synthesizeSpeechAudio(text, lang);
      if (playbackTokenRef.current !== token) return;

      if (Platform.OS === "web") {
        const AudioCtor = (globalThis as unknown as {
          Audio?: new (src: string) => {
            play: () => Promise<void>;
            pause: () => void;
            onended: (() => void) | null;
            onerror: (() => void) | null;
          };
        }).Audio;
        if (!AudioCtor) {
          speakWithDeviceFallback(text, index, lang, token);
          return;
        }
        const blob = new Blob([audioBuffer], { type: "audio/mpeg" });
        const objectUrl = URL.createObjectURL(blob);
        const audio = new AudioCtor(objectUrl);
        const cleanup = () => {
          URL.revokeObjectURL(objectUrl);
          if (webAudioRef.current) {
            webAudioRef.current = null;
          }
        };
        webAudioRef.current = {
          stop: () => {
            try {
              audio.pause();
            } catch {
              // Ignore web audio pause error
            }
            cleanup();
          },
        };
        audio.onended = () => {
          cleanup();
          if (playbackTokenRef.current === token) {
            setSpeakingIndex(null);
          }
        };
        audio.onerror = () => {
          cleanup();
          speakWithDeviceFallback(text, index, lang, token);
        };
        setLoadingSpeechIndex(null);
        setSpeakingIndex(index);
        await audio.play();
        return;
      }

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      if (playbackTokenRef.current !== token) return;

      const replyFile = new File(Paths.cache, "sahayak-reply.mp3");
      replyFile.create({ overwrite: true });
      await replyFile.write(new Uint8Array(audioBuffer));
      if (playbackTokenRef.current !== token) return;

      const player = createAudioPlayer({ uri: replyFile.uri });
      playerRef.current = player;

      player.addListener("playbackStatusUpdate", (status) => {
        if (playbackTokenRef.current !== token) return;
        if (status.didJustFinish) {
          setSpeakingIndex(null);
          try {
            player.remove();
          } catch {
            // Ignore cleanup errors
          }
          if (playerRef.current === player) {
            playerRef.current = null;
          }
        }
      });

      setLoadingSpeechIndex(null);
      setSpeakingIndex(index);
      player.play();
    } catch {
      speakWithDeviceFallback(text, index, lang, token);
    }
  }

  async function submitQuestion(rawText: string) {
    const text = rawText.trim();
    if (!text || sending) return;

    await stopSpeaking();
    setVoiceError(null);
    setQuestion("");

    const history = messages.slice(-12).map((item) => ({
      role: item.role,
      text: item.text,
    }));

    let assistantMessageIndex = -1;
    setMessages((current) => {
      assistantMessageIndex = current.length + 1;
      return [...current, { role: "farmer", text, language }];
    });
    setSending(true);

    try {
      const reply = await askAssistant(text, language, history);
      const nextMessage: Message = {
        role: "assistant",
        text: reply.answer,
        note: RESPONSE_NOTES[reply.status] ?? "CHECK SOURCE",
        language,
      };
      setMessages((current) => {
        assistantMessageIndex = current.length;
        return [...current, nextMessage];
      });
      if (autoSpeak && assistantMessageIndex >= 0) {
        void speakMessage(reply.answer, assistantMessageIndex, language);
      }
    } catch (requestError) {
      const errorText =
        requestError instanceof Error ? requestError.message : "Could not reach the assistant service.";
      setMessages((current) => {
        assistantMessageIndex = current.length;
        return [...current, { role: "assistant", text: errorText, note: "CONNECTION ERROR", language }];
      });
      if (autoSpeak && assistantMessageIndex >= 0) {
        void speakMessage(errorText, assistantMessageIndex, language);
      }
    } finally {
      setSending(false);
    }
  }

  async function startRecording() {
    if (sending || transcribing || isRecording) return;
    setVoiceError(null);
    await stopSpeaking();

    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setVoiceError("Microphone permission is required to ask by voice.");
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setVoiceError("Could not start microphone recording on this device.");
    }
  }

  async function cancelRecording() {
    if (!isRecording) return;
    try {
      await recorder.stop();
    } catch {
      // Ignore stop error on cancel
    } finally {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    }
  }

  async function stopAndTranscribe() {
    if (!isRecording || transcribing) return;
    setVoiceError(null);
    setTranscribing(true);

    try {
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});

      const recordingUri = recorder.uri;
      if (!recordingUri) {
        setVoiceError("No audio was captured. Please try speaking again.");
        return;
      }

      const result = await transcribeSpeech(recordingUri, language);
      const spokenText = result.text.trim();
      if (!spokenText) {
        setVoiceError("Could not hear any speech. Please try again.");
        return;
      }
      await submitQuestion(spokenText);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not transcribe voice recording.";
      setVoiceError(msg);
    } finally {
      setTranscribing(false);
    }
  }

  async function processScannedImage(uri: string, mimeType?: string | null, base64Data?: string | null) {
    if (sending || transcribing || scanning) return;
    await stopSpeaking();
    setVoiceError(null);

    const caption = question.trim();
    setQuestion("");

    let assistantMessageIndex = -1;
    setMessages((current) => {
      assistantMessageIndex = current.length + 1;
      return [
        ...current,
        {
          role: "farmer",
          text: caption || "Scanned crop photo for diagnosis & pesticide details",
          language,
          imageUri: uri,
        },
      ];
    });
    setScanning(true);

    try {
      const reply = await diagnoseCrop(uri, mimeType ?? undefined, language, caption, base64Data);
      const nextMessage: Message = {
        role: "assistant",
        text: reply.message,
        note: RESPONSE_NOTES[reply.status] ?? "CROP SCAN",
        language,
        sources: reply.sources,
      };
      setMessages((current) => {
        assistantMessageIndex = current.length;
        return [...current, nextMessage];
      });
      if (autoSpeak && assistantMessageIndex >= 0) {
        void speakMessage(reply.message, assistantMessageIndex, language);
      }
    } catch (uploadError) {
      const errorText =
        uploadError instanceof Error ? uploadError.message : "Could not analyze the crop photo.";
      setMessages((current) => {
        assistantMessageIndex = current.length;
        return [...current, { role: "assistant", text: errorText, note: "SCAN ERROR", language }];
      });
    } finally {
      setScanning(false);
    }
  }

  async function pickCropFromCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setVoiceError("Camera permission is required to scan a crop photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.55,
      allowsEditing: true,
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    await processScannedImage(asset.uri, asset.mimeType, asset.base64);
  }

  async function pickCropFromGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setVoiceError("Photo library permission is required to select a crop photo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.55,
      allowsEditing: true,
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    await processScannedImage(asset.uri, asset.mimeType, asset.base64);
  }

  function handleScanCrop() {
    if (busy || isRecording) return;
    if (Platform.OS === "web") {
      void pickCropFromGallery();
      return;
    }
    Alert.alert("Scan a crop", "Take a clear photo or pick one from your gallery.", [
      { text: "Camera", onPress: () => void pickCropFromCamera() },
      { text: "Gallery", onPress: () => void pickCropFromGallery() },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function handleClearChat() {
    await stopSpeaking();
    setVoiceError(null);
    setQuestion("");
    setMessages([]);
    clearExchanges().catch(() => {
      // Ignore cache clear failures
    });
  }

  const busy = sending || transcribing || scanning;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <Link href="/" asChild>
          <Pressable style={styles.back} accessibilityLabel="Go back">
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </Link>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Ask Sahayak</Text>
          <Text style={styles.headerSub}>Ask by mic or text · Listen anytime</Text>
        </View>
        <View style={styles.headerActions}>
          {messages.length > 0 && (
            <Pressable
              onPress={() => void handleClearChat()}
              style={styles.clearButton}
              accessibilityLabel="Clear chat"
            >
              <Text style={styles.clearButtonText}>Clear</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) {
                void stopSpeaking();
              }
            }}
            style={[styles.voiceToggle, autoSpeak ? styles.voiceToggleOn : styles.voiceToggleOff]}
            accessibilityRole="switch"
            accessibilityState={{ checked: autoSpeak }}
            accessibilityLabel="Auto-speak replies"
          >
            <Text style={[styles.voiceToggleText, autoSpeak && styles.voiceToggleTextOn]}>
              {autoSpeak ? "🔊 Auto" : "🔇 Muted"}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.languageRow} accessibilityRole="radiogroup" accessibilityLabel="Response language">
        {languages.map((option) => (
          <Pressable
            key={option.code}
            onPress={() => setLanguage(option.code)}
            accessibilityRole="radio"
            accessibilityState={{ selected: language === option.code }}
            style={[styles.languageOption, language === option.code && styles.languageOptionSelected]}
          >
            <Text style={[styles.languageOptionText, language === option.code && styles.languageOptionTextSelected]}>
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView ref={scrollViewRef} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <View style={styles.welcome}>
            <Text style={styles.welcomeMark}>ನಮಸ್ಕಾರ</Text>
            <Text style={styles.welcomeTitle}>How can I help with your farm?</Text>
            <Text style={styles.welcomeBody}>
              Tap 📷 to scan a crop photo, 🎤 to speak, or type below. Sahayak replies in text and voice together.
            </Text>
          </View>
        ) : (
          messages.map((message, index) => {
            const isSpeaking = speakingIndex === index;
            const isLoadingSpeech = loadingSpeechIndex === index;
            return (
              <View
                key={`${index}-${message.role}`}
                style={[styles.message, message.role === "farmer" ? styles.farmerMessage : styles.assistantMessage]}
              >
                {message.role === "assistant" && (
                  <View style={styles.assistantHeader}>
                    <Text style={styles.assistantLabel}>SAHAYAK  ·  {message.note?.toUpperCase()}</Text>
                    <Pressable
                      onPress={() => void speakMessage(message.text, index, message.language ?? language)}
                      style={[styles.speakButton, (isSpeaking || isLoadingSpeech) && styles.speakButtonActive]}
                      accessibilityLabel={isSpeaking ? "Stop listening" : "Listen to reply"}
                    >
                      <Text style={[styles.speakButtonText, (isSpeaking || isLoadingSpeech) && styles.speakButtonTextActive]}>
                        {isLoadingSpeech ? "⏳ ..." : isSpeaking ? "⏹ Stop" : "🔊 Listen"}
                      </Text>
                    </Pressable>
                  </View>
                )}
                {message.imageUri && (
                  <Image source={{ uri: message.imageUri }} style={styles.chatImage} resizeMode="cover" />
                )}
                <Text style={[styles.messageText, message.role === "farmer" && styles.farmerText]}>{message.text}</Text>
                {message.role === "assistant" && message.sources && message.sources.length > 0 && (
                  <Text style={styles.sourceText}>Sources: {message.sources.join(", ")}</Text>
                )}
              </View>
            );
          })
        )}

        {(sending || transcribing || scanning) && (
          <View style={styles.loading}>
            <ActivityIndicator color="#1f5738" />
            <Text style={styles.loadingText}>
              {scanning
                ? "Scanning crop photo & checking pesticide docs..."
                : transcribing
                  ? "Listening to your voice..."
                  : "Checking sources..."}
            </Text>
          </View>
        )}
      </ScrollView>

      {voiceError && (
        <View style={styles.voiceErrorBanner}>
          <Text style={styles.voiceErrorText}>{voiceError}</Text>
          <Pressable onPress={() => setVoiceError(null)} accessibilityLabel="Dismiss voice notice">
            <Text style={styles.voiceErrorDismiss}>✕</Text>
          </Pressable>
        </View>
      )}

      {isRecording && (
        <View style={styles.recordingBanner}>
          <View style={styles.recordingDot} />
          <Text style={styles.recordingText}>
            Listening ({formatDuration(recorderState.durationMillis)}) · Tap Mic to send
          </Text>
          <Pressable onPress={() => void cancelRecording()} style={styles.cancelRecordingBtn} accessibilityLabel="Cancel recording">
            <Text style={styles.cancelRecordingText}>Cancel</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.composer}>
        <Pressable
          onPress={handleScanCrop}
          disabled={busy || isRecording}
          style={({ pressed }) => [
            styles.iconButton,
            (busy || isRecording) && styles.sendDisabled,
            pressed && styles.sendPressed,
          ]}
          accessibilityLabel="Scan a crop photo"
        >
          <Text style={styles.micIcon}>📷</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            if (isRecording) {
              void stopAndTranscribe();
            } else {
              void startRecording();
            }
          }}
          disabled={busy}
          style={({ pressed }) => [
            styles.micButton,
            isRecording && styles.micButtonRecording,
            busy && styles.sendDisabled,
            pressed && styles.sendPressed,
          ]}
          accessibilityLabel={isRecording ? "Stop and send voice question" : "Record voice question"}
        >
          <Text style={styles.micIcon}>{isRecording ? "⏹" : "🎤"}</Text>
        </Pressable>

        <TextInput
          value={question}
          onChangeText={setQuestion}
          placeholder={isRecording ? "Recording voice..." : "Type, speak, or scan crop..."}
          placeholderTextColor="#8b958c"
          multiline
          maxLength={2000}
          editable={!isRecording && !transcribing}
          style={styles.input}
          accessibilityLabel="Your farming question"
        />

        <Pressable
          onPress={() => void submitQuestion(question)}
          disabled={!question.trim() || busy || isRecording}
          style={({ pressed }) => [
            styles.sendButton,
            (!question.trim() || busy || isRecording) && styles.sendDisabled,
            pressed && styles.sendPressed,
          ]}
          accessibilityLabel="Send question"
        >
          <Text style={styles.sendIcon}>↑</Text>
        </Pressable>
      </View>
      <Text style={styles.disclaimer}>For urgent crop or chemical decisions, contact a local agricultural officer.</Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f6f7ef" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 15,
    backgroundColor: "#fffefa",
    borderBottomWidth: 1,
    borderColor: "#e6e8df",
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#edf0e7",
    alignItems: "center",
    justifyContent: "center",
  },
  backText: { color: "#28563a", fontSize: 30, lineHeight: 32 },
  headerCopy: { flex: 1 },
  headerTitle: { color: "#1e3c2a", fontSize: 18, fontWeight: "800" },
  headerSub: { color: "#788378", fontSize: 11, marginTop: 3 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  clearButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#d3d7cc",
    backgroundColor: "#f1f3eb",
  },
  clearButtonText: { color: "#526657", fontSize: 11, fontWeight: "700" },
  voiceToggle: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  voiceToggleOn: { backgroundColor: "#e8f2ec", borderColor: "#1f5738" },
  voiceToggleOff: { backgroundColor: "#f1f3eb", borderColor: "#d3d7cc" },
  voiceToggleText: { color: "#526657", fontSize: 11, fontWeight: "700" },
  voiceToggleTextOn: { color: "#1f5738" },
  languageRow: {
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#fffefa",
    borderBottomWidth: 1,
    borderColor: "#e6e8df",
  },
  languageOption: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    backgroundColor: "#f1f3eb",
    paddingHorizontal: 4,
  },
  languageOptionSelected: { backgroundColor: "#1f5738" },
  languageOptionText: { color: "#526657", fontSize: 11, fontWeight: "700" },
  languageOptionTextSelected: { color: "#fffefa" },
  thread: { flexGrow: 1, padding: 18, gap: 13, justifyContent: "flex-end" },
  welcome: {
    padding: 20,
    backgroundColor: "#fffefa",
    borderLeftWidth: 3,
    borderLeftColor: "#d39b39",
    marginBottom: 10,
  },
  welcomeMark: { color: "#8b6a2d", fontSize: 14, fontWeight: "800", marginBottom: 14 },
  welcomeTitle: { color: "#203c2a", fontSize: 21, lineHeight: 28, fontWeight: "800", marginBottom: 9 },
  welcomeBody: { color: "#68766b", fontSize: 14, lineHeight: 21 },
  message: { maxWidth: "88%", padding: 14, borderRadius: 8 },
  farmerMessage: { alignSelf: "flex-end", backgroundColor: "#1f5738" },
  assistantMessage: {
    alignSelf: "flex-start",
    backgroundColor: "#fffefa",
    borderWidth: 1,
    borderColor: "#e4e6d9",
  },
  assistantHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 7,
  },
  assistantLabel: { flex: 1, color: "#8a6c34", fontSize: 9, fontWeight: "800" },
  speakButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#eef2ea",
    borderWidth: 1,
    borderColor: "#d8dfd2",
  },
  speakButtonActive: { backgroundColor: "#1f5738", borderColor: "#1f5738" },
  speakButtonText: { color: "#28563a", fontSize: 10, fontWeight: "700" },
  speakButtonTextActive: { color: "#fffefa" },
  messageText: { color: "#2c4433", fontSize: 15, lineHeight: 22 },
  farmerText: { color: "#fffefa" },
  chatImage: { width: 220, height: 180, borderRadius: 6, marginBottom: 8, backgroundColor: "#e4e8dc" },
  sourceText: { marginTop: 8, color: "#68766b", fontSize: 11, fontStyle: "italic" },
  loading: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, padding: 11 },
  loadingText: { color: "#6e7c70", fontSize: 12 },
  voiceErrorBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#fdf0ed",
    borderTopWidth: 1,
    borderColor: "#f0c9c0",
  },
  voiceErrorText: { flex: 1, color: "#9c3525", fontSize: 12, fontWeight: "600" },
  voiceErrorDismiss: { color: "#9c3525", fontSize: 14, fontWeight: "700", paddingHorizontal: 4 },
  recordingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#f9ece9",
    borderTopWidth: 1,
    borderColor: "#ecc8c0",
  },
  recordingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#c83c2b" },
  recordingText: { flex: 1, color: "#7f271c", fontSize: 12, fontWeight: "700" },
  cancelRecordingBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#fffefa",
    borderWidth: 1,
    borderColor: "#dfc1ba",
  },
  cancelRecordingText: { color: "#7f271c", fontSize: 11, fontWeight: "700" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 9,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 8,
    backgroundColor: "#fffefa",
    borderTopWidth: 1,
    borderColor: "#e6e8df",
  },
  iconButton: {
    width: 44,
    height: 47,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#edf0e7",
    borderWidth: 1,
    borderColor: "#d6dcd0",
  },
  micButton: {
    width: 44,
    height: 47,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#edf0e7",
    borderWidth: 1,
    borderColor: "#d6dcd0",
  },
  micButtonRecording: { backgroundColor: "#c83c2b", borderColor: "#a82d1f" },
  micIcon: { fontSize: 20 },
  input: {
    flex: 1,
    maxHeight: 110,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 11,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#dfe3d8",
    color: "#203c2a",
    fontSize: 15,
    backgroundColor: "#fbfcf8",
  },
  sendButton: {
    width: 47,
    height: 47,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1f5738",
  },
  sendDisabled: { backgroundColor: "#a8b5a7" },
  sendPressed: { opacity: 0.8 },
  sendIcon: { color: "#fffefa", fontSize: 25, fontWeight: "700", lineHeight: 29 },
  disclaimer: {
    paddingHorizontal: 15,
    paddingBottom: 12,
    color: "#7b867d",
    fontSize: 10,
    textAlign: "center",
    backgroundColor: "#fffefa",
  },
});
