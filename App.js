import { useEffect, useRef, useState, useCallback } from "react";
import { StatusBar } from "expo-status-bar";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  Vibration,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

const { width } = Dimensions.get("window");

/* ============================ Konfiguration ============================ */

const THEMES = [
  { id: "aurora",  name: "Aurora",          bg: "#0b1026", text: "#ffffff", sub: "rgba(255,255,255,0.6)", accent: "#a78bfa", accent2: "#22d3ee", orbs: ["#6366f1", "#22d3ee", "#ec4899"] },
  { id: "sunset",  name: "Sonnenuntergang", bg: "#180a12", text: "#ffffff", sub: "rgba(255,255,255,0.6)", accent: "#fb7185", accent2: "#fbbf24", orbs: ["#f43f5e", "#fb923c", "#fbbf24"] },
  { id: "emerald", name: "Smaragd",         bg: "#04140f", text: "#ffffff", sub: "rgba(255,255,255,0.6)", accent: "#34d399", accent2: "#a3e635", orbs: ["#059669", "#10b981", "#84cc16"] },
  { id: "ocean",   name: "Tiefsee",         bg: "#06101f", text: "#ffffff", sub: "rgba(255,255,255,0.6)", accent: "#38bdf8", accent2: "#818cf8", orbs: ["#0ea5e9", "#3b82f6", "#6366f1"] },
  { id: "cyber",   name: "Cyber",           bg: "#0a0612", text: "#ffffff", sub: "rgba(255,255,255,0.6)", accent: "#e879f9", accent2: "#22d3ee", orbs: ["#d946ef", "#8b5cf6", "#06b6d4"] },
  { id: "rose",    name: "Roségold",        bg: "#1a0f14", text: "#ffffff", sub: "rgba(255,255,255,0.6)", accent: "#fda4af", accent2: "#fcd34d", orbs: ["#fb7185", "#f472b6", "#fcd34d"] },
  { id: "platin",  name: "Platin",          bg: "#0a0a0b", text: "#ffffff", sub: "rgba(255,255,255,0.55)", accent: "#e5e7eb", accent2: "#9ca3af", orbs: ["#374151", "#4b5563", "#6b7280"] },
];

const CATEGORIES = [
  { id: "schule",     name: "Schule",     emoji: "📚", color: "#60a5fa" },
  { id: "arbeit",     name: "Arbeit",     emoji: "💼", color: "#a78bfa" },
  { id: "privat",     name: "Privat",     emoji: "🏠", color: "#34d399" },
  { id: "sport",      name: "Sport",      emoji: "🏋️", color: "#fb7185" },
  { id: "gesundheit", name: "Gesundheit", emoji: "🩺", color: "#22d3ee" },
  { id: "sonstiges",  name: "Sonstiges",  emoji: "✨", color: "#fbbf24" },
];

const EVENT_COLORS = ["#a78bfa", "#22d3ee", "#fb7185", "#34d399", "#fbbf24", "#f472b6", "#60a5fa", "#f97316", "#e879f9", "#4ade80"];
const EMOJIS = ["📝", "📚", "🚗", "💼", "🎉", "🏋️", "🩺", "✈️", "🍽️", "🎂", "⚽", "🎸", "💻", "🛒", "☕", "🎬", "🎓", "❤️", "🏠", "🎵", "🍕", "💊", "📞", "🎮"];
const REMINDERS = [
  { label: "Keine", m: null }, { label: "Pünktlich", m: 0 }, { label: "5 Min", m: 5 }, { label: "10 Min", m: 10 },
  { label: "20 Min", m: 20 }, { label: "30 Min", m: 30 }, { label: "1 Std", m: 60 }, { label: "2 Std", m: 120 }, { label: "1 Tag", m: 1440 },
];
const RECUR = [
  { label: "Einmalig", v: "none" }, { label: "Täglich", v: "daily" }, { label: "Wöchentlich", v: "weekly" }, { label: "Monatlich", v: "monthly" },
];
const ALARM_SOUNDS = [
  { id: "beep",  name: "Klassisch", file: require("./assets/sounds/beep.wav") },
  { id: "siren", name: "Sirene",    file: require("./assets/sounds/siren.wav") },
  { id: "chime", name: "Sanft",     file: require("./assets/sounds/chime.wav") },
];
const VOLUMES = [
  { label: "25 %", v: 0.25 }, { label: "50 %", v: 0.5 }, { label: "75 %", v: 0.75 }, { label: "Max", v: 1 },
];

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
} catch (e) {}

/* ============================ Helfer ============================ */

function haptic(kind) {
  try {
    if (kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === "warn") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch (e) {}
}
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function nextOccurrence(ts, rec) {
  const d = new Date(ts);
  if (rec === "daily") d.setDate(d.getDate() + 1);
  else if (rec === "weekly") d.setDate(d.getDate() + 7);
  else if (rec === "monthly") d.setMonth(d.getMonth() + 1);
  return d.getTime();
}
function fmtDate(ts, use24h) {
  const d = new Date(ts);
  const days = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  let h = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  let time;
  if (use24h) time = String(h).padStart(2, "0") + ":" + min;
  else { const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; time = h + ":" + min + " " + ap; }
  return days[d.getDay()] + " " + dd + "." + mm + " · " + time;
}
function fmtCountdown(ms) {
  const past = ms <= 0;
  let s = Math.floor(Math.abs(ms) / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  let out;
  if (d > 0) out = d + "T " + h + "Std";
  else if (h > 0) out = h + "Std " + m + "Min";
  else if (m > 0) out = m + "Min " + sec + "s";
  else out = sec + "s";
  return past ? "vor " + out : "in " + out;
}
async function scheduleNotif(ev) {
  if (ev.reminderM === null || ev.reminderM === undefined) return null;
  try {
    const when = new Date(ev.datetime - ev.reminderM * 60000);
    if (when <= new Date()) return null;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) { const req = await Notifications.requestPermissionsAsync(); if (!req.granted) return null; }
    return await Notifications.scheduleNotificationAsync({
      content: { title: ev.emoji + "  " + ev.title, body: ev.description || "Dein Termin steht an.", sound: true },
      trigger: when,
    });
  } catch (e) { return null; }
}
async function cancelNotif(id) { if (!id) return; try { await Notifications.cancelScheduledNotificationAsync(id); } catch (e) {} }

/* ============================ Bausteine ============================ */

function Tap({ onPress, children, style, scaleTo = 0.93 }) {
  const s = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={() => Animated.spring(s, { toValue: scaleTo, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(s, { toValue: 1, friction: 3, useNativeDriver: true }).start()}
      onPress={onPress}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
function Chip({ label, active, onPress, theme }) {
  return (
    <Tap onPress={onPress} style={[styles.chip, { borderColor: active ? theme.accent : "rgba(255,255,255,0.15)", backgroundColor: active ? theme.accent : "rgba(255,255,255,0.05)" }]}>
      <Text style={{ color: active ? "#0b1026" : theme.sub, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </Tap>
  );
}
function Confetti({ trigger, theme }) {
  const N = 20;
  const parts = useRef([...Array(N)].map(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), o: new Animated.Value(0), r: new Animated.Value(0) }))).current;
  useEffect(() => {
    if (!trigger) return;
    parts.forEach((p, i) => {
      p.x.setValue(0); p.y.setValue(0); p.o.setValue(1); p.r.setValue(0);
      const angle = (Math.PI * 2 * i) / N, dist = 90 + Math.random() * 80;
      Animated.parallel([
        Animated.timing(p.x, { toValue: Math.cos(angle) * dist, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.y, { toValue: Math.sin(angle) * dist + 60, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.r, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(p.o, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ]).start();
    });
  }, [trigger]);
  const colors = [theme.accent, theme.accent2, "#fbbf24", "#fb7185", "#34d399"];
  return (
    <View pointerEvents="none" style={styles.confetti}>
      {parts.map((p, i) => (
        <Animated.View key={i} style={{ position: "absolute", width: 9, height: 9, borderRadius: 2, backgroundColor: colors[i % colors.length], opacity: p.o, transform: [{ translateX: p.x }, { translateY: p.y }, { rotate: p.r.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "540deg"] }) }] }} />
      ))}
    </View>
  );
}
function StatCard({ label, value, color, theme }) {
  return (
    <View style={[styles.statCard, { borderColor: "rgba(255,255,255,0.12)" }]}>
      <Text style={{ color, fontSize: 26, fontWeight: "900" }}>{value}</Text>
      <Text style={{ color: theme.sub, fontSize: 11, fontWeight: "700", letterSpacing: 1, marginTop: 2 }}>{label}</Text>
    </View>
  );
}
function EventCard({ ev, index, now, use24h, theme, onEdit, onDelete, onToggle }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 450, delay: Math.min(index, 8) * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [26, 0] });
  const remaining = ev.datetime - now;
  const isPast = remaining <= 0 && !ev.done;
  const cat = CATEGORIES.find((c) => c.id === ev.category);
  return (
    <Animated.View style={{ opacity: anim, transform: [{ translateY }] }}>
      <View style={[styles.card, { borderColor: isPast ? "#f87171" : "rgba(255,255,255,0.12)", opacity: ev.done ? 0.55 : 1 }]}>
        <Tap onPress={() => onToggle(ev)} scaleTo={0.8} style={[styles.check, { borderColor: ev.color, backgroundColor: ev.done ? ev.color : "transparent" }]}>
          <Text style={{ color: "#0b1026", fontWeight: "900", fontSize: 14 }}>{ev.done ? "✓" : ""}</Text>
        </Tap>
        <View style={[styles.cardStripe, { backgroundColor: ev.color }]} />
        <Pressable style={{ flex: 1, paddingLeft: 12 }} onPress={() => onEdit(ev)}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 3, flexWrap: "wrap" }}>
            <Text style={{ fontSize: 22, marginRight: 7 }}>{ev.emoji}</Text>
            <Text style={[styles.cardTitle, { color: theme.text, textDecorationLine: ev.done ? "line-through" : "none" }]} numberOfLines={1}>{ev.title}</Text>
            {ev.priority === "high" && <Text style={{ fontSize: 13, marginLeft: 4 }}>🔥</Text>}
            {ev.recurrence && ev.recurrence !== "none" && <Text style={{ fontSize: 12, marginLeft: 4 }}>🔁</Text>}
            {ev.alarm === true && <Text style={{ fontSize: 12, marginLeft: 4 }}>⏰</Text>}
          </View>
          {!!ev.description && <Text style={[styles.cardDesc, { color: theme.sub }]} numberOfLines={1}>{ev.description}</Text>}
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
            {cat && <View style={[styles.catTag, { backgroundColor: cat.color + "22" }]}><Text style={{ color: cat.color, fontSize: 10, fontWeight: "700" }}>{cat.emoji} {cat.name}</Text></View>}
            <Text style={[styles.cardDate, { color: theme.sub }]}>{fmtDate(ev.datetime, use24h)}</Text>
          </View>
        </Pressable>
        <View style={{ alignItems: "flex-end", justifyContent: "space-between", alignSelf: "stretch" }}>
          <View style={[styles.countdownPill, { backgroundColor: ev.done ? "rgba(255,255,255,0.08)" : (isPast ? "#f8717122" : ev.color + "22"), borderColor: ev.done ? "rgba(255,255,255,0.2)" : (isPast ? "#f87171" : ev.color) }]}>
            <Text style={{ color: ev.done ? theme.sub : (isPast ? "#f87171" : ev.color), fontWeight: "800", fontSize: 11 }}>{ev.done ? "erledigt" : fmtCountdown(remaining)}</Text>
          </View>
          <Tap onPress={() => onDelete(ev)} scaleTo={0.8} style={styles.deleteBtn}><Text style={{ color: theme.sub, fontSize: 16 }}>✕</Text></Tap>
        </View>
      </View>
    </Animated.View>
  );
}

/* ============================ App ============================ */

export default function App() {
  const [events, setEvents] = useState([]);
  const [themeId, setThemeId] = useState("aurora");
  const [use24h, setUse24h] = useState(true);
  const [screen, setScreen] = useState("home");
  const [now, setNow] = useState(Date.now());
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [filterCat, setFilterCat] = useState(null);
  const [confettiKey, setConfettiKey] = useState(0);

  // Alarm-Einstellungen
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [alarmSound, setAlarmSound] = useState("beep");
  const [alarmVolume, setAlarmVolume] = useState(1);
  const [vibrationOn, setVibrationOn] = useState(true);
  const [currentAlarm, setCurrentAlarm] = useState(null);
  const soundRef = useRef(null);
  const previewRef = useRef(null);
  const firedRef = useRef(new Set());
  const timersRef = useRef([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [fTitle, setFTitle] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fEmoji, setFEmoji] = useState("📝");
  const [fColor, setFColor] = useState(EVENT_COLORS[0]);
  const [fDate, setFDate] = useState(new Date(Date.now() + 3600000));
  const [fReminder, setFReminder] = useState(20);
  const [fCat, setFCat] = useState("sonstiges");
  const [fPrio, setFPrio] = useState("normal");
  const [fRecur, setFRecur] = useState("none");
  const [fAlarm, setFAlarm] = useState(true);
  const [showPicker, setShowPicker] = useState(false);

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  const float1 = useRef(new Animated.Value(0)).current;
  const float2 = useRef(new Animated.Value(0)).current;
  const float3 = useRef(new Animated.Value(0)).current;
  const headerAnim = useRef(new Animated.Value(0)).current;
  const heroPulse = useRef(new Animated.Value(0)).current;
  const alarmPulse = useRef(new Animated.Value(0)).current;
  const intro = useRef(new Animated.Value(0)).current;
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    try { setAudioModeAsync({ playsInSilentMode: true }); } catch (e) {}
    const loop = (v, dur) => Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop(float1, 4000).start(); loop(float2, 5200).start(); loop(float3, 6000).start();
    loop(heroPulse, 2200).start(); loop(alarmPulse, 700).start();
    Animated.timing(headerAnim, { toValue: 1, duration: 800, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.sequence([
      Animated.timing(intro, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(450),
      Animated.timing(intro, { toValue: 2, duration: 500, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]).start(() => setShowIntro(false));
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      timersRef.current.forEach((id) => clearTimeout(id));
      try { Vibration.cancel(); } catch (e) {}
      try { if (soundRef.current) soundRef.current.remove(); } catch (e) {}
    };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const e = await AsyncStorage.getItem("events_v2");
        const th = await AsyncStorage.getItem("theme_v2");
        const h = await AsyncStorage.getItem("use24h_v2");
        const ae = await AsyncStorage.getItem("alarm_enabled");
        const as = await AsyncStorage.getItem("alarm_sound");
        const av = await AsyncStorage.getItem("alarm_volume");
        const avi = await AsyncStorage.getItem("alarm_vibration");
        if (e) { const parsed = JSON.parse(e); setEvents(parsed); parsed.forEach((ev) => { if (ev.datetime <= Date.now()) firedRef.current.add(ev.id); }); }
        if (th) setThemeId(th);
        if (h) setUse24h(h === "1");
        if (ae) setAlarmEnabled(ae === "1");
        if (as) setAlarmSound(as);
        if (av) setAlarmVolume(parseFloat(av));
        if (avi) setVibrationOn(avi === "1");
      } catch (err) {}
      setLoaded(true);
    })();
  }, []);

  useEffect(() => { if (loaded) AsyncStorage.setItem("events_v2", JSON.stringify(events)); }, [events, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem("theme_v2", themeId); }, [themeId, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem("use24h_v2", use24h ? "1" : "0"); }, [use24h, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem("alarm_enabled", alarmEnabled ? "1" : "0"); }, [alarmEnabled, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem("alarm_sound", alarmSound); }, [alarmSound, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem("alarm_volume", String(alarmVolume)); }, [alarmVolume, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem("alarm_vibration", vibrationOn ? "1" : "0"); }, [vibrationOn, loaded]);

  // Alarm-Auslöser
  useEffect(() => {
    if (!loaded || !alarmEnabled || currentAlarm) return;
    const due = events.find((e) => !e.done && e.alarm === true && e.datetime <= now && !firedRef.current.has(e.id));
    if (due) { firedRef.current.add(due.id); startAlarm(due); }
  }, [now, events, loaded, alarmEnabled, currentAlarm]);

  async function startAlarm(ev) {
    setCurrentAlarm(ev);
    haptic("warn");
    try { if (vibrationOn) Vibration.vibrate([0, 600, 400], true); } catch (e) {}
    try {
      const def = ALARM_SOUNDS.find((s) => s.id === alarmSound) || ALARM_SOUNDS[0];
      if (soundRef.current) { try { soundRef.current.remove(); } catch (e) {} soundRef.current = null; }
      const player = createAudioPlayer(def.file);
      player.loop = true;
      player.volume = alarmVolume;
      player.play();
      soundRef.current = player;
    } catch (e) {}
  }
  async function stopAlarm() {
    try { Vibration.cancel(); } catch (e) {}
    try { if (soundRef.current) { soundRef.current.pause(); soundRef.current.remove(); soundRef.current = null; } } catch (e) {}
  }
  function dismissAlarm() { haptic(); stopAlarm(); setCurrentAlarm(null); }
  function snoozeAlarm() {
    haptic();
    const ev = currentAlarm;
    stopAlarm(); setCurrentAlarm(null);
    if (!ev) return;
    const tid = setTimeout(() => { firedRef.current.delete(ev.id); }, 5 * 60000);
    timersRef.current.push(tid);
  }
  async function previewSound(def) {
    haptic();
    try {
      if (previewRef.current) { try { previewRef.current.remove(); } catch (e) {} previewRef.current = null; }
      const player = createAudioPlayer(def.file);
      player.volume = alarmVolume;
      player.play();
      previewRef.current = player;
    } catch (e) {}
  }

  const openAdd = () => {
    haptic();
    setEditId(null); setFTitle(""); setFDesc(""); setFEmoji("📝"); setFColor(EVENT_COLORS[0]);
    setFDate(new Date(Date.now() + 3600000)); setFReminder(20); setFCat("sonstiges"); setFPrio("normal"); setFRecur("none");
    setFAlarm(alarmEnabled); setShowPicker(false); setModalOpen(true);
  };
  const openEdit = (ev) => {
    haptic();
    setEditId(ev.id); setFTitle(ev.title); setFDesc(ev.description || ""); setFEmoji(ev.emoji); setFColor(ev.color);
    setFDate(new Date(ev.datetime)); setFReminder(ev.reminderM); setFCat(ev.category || "sonstiges");
    setFPrio(ev.priority || "normal"); setFRecur(ev.recurrence || "none"); setFAlarm(ev.alarm === true); setShowPicker(false); setModalOpen(true);
  };

  const save = useCallback(async () => {
    if (!fTitle.trim()) { haptic("warn"); return; }
    haptic("success");
    const base = { title: fTitle.trim(), description: fDesc.trim(), emoji: fEmoji, color: fColor, datetime: fDate.getTime(), reminderM: fReminder, category: fCat, priority: fPrio, recurrence: fRecur, alarm: fAlarm };
    if (editId) {
      const old = events.find((e) => e.id === editId);
      if (old) await cancelNotif(old.notifId);
      firedRef.current.delete(editId);
      const notifId = await scheduleNotif(base);
      setEvents((prev) => prev.map((e) => (e.id === editId ? { ...e, ...base, notifId } : e)));
    } else {
      const notifId = await scheduleNotif(base);
      setEvents((prev) => [...prev, { id: genId(), ...base, notifId, done: false }]);
    }
    setModalOpen(false);
  }, [fTitle, fDesc, fEmoji, fColor, fDate, fReminder, fCat, fPrio, fRecur, fAlarm, editId, events]);

  const remove = async (ev) => {
    haptic("warn");
    await cancelNotif(ev.notifId);
    firedRef.current.delete(ev.id);
    setEvents((prev) => prev.filter((e) => e.id !== ev.id));
  };

  const toggleDone = async (ev) => {
    if (!ev.done) { haptic("success"); setConfettiKey((k) => k + 1); } else haptic();
    if (!ev.done && ev.recurrence && ev.recurrence !== "none") {
      const nd = nextOccurrence(ev.datetime, ev.recurrence);
      const newEv = { ...ev, id: genId(), datetime: nd, done: false, notifId: null };
      newEv.notifId = await scheduleNotif(newEv);
      setEvents((prev) => prev.map((e) => (e.id === ev.id ? { ...e, done: true } : e)).concat(newEv));
    } else {
      setEvents((prev) => prev.map((e) => (e.id === ev.id ? { ...e, done: !e.done } : e)));
    }
  };

  const filtered = events.filter((e) => {
    if (filterCat && e.category !== filterCat) return false;
    if (query.trim()) { const q = query.toLowerCase(); if (!e.title.toLowerCase().includes(q) && !(e.description || "").toLowerCase().includes(q)) return false; }
    return true;
  });
  const sortedActive = filtered.filter((e) => !e.done).sort((a, b) => a.datetime - b.datetime);
  const doneList = filtered.filter((e) => e.done).sort((a, b) => b.datetime - a.datetime);

  const today0 = startOfDay(now), tomorrow0 = today0 + 86400000, dayAfter = tomorrow0 + 86400000, weekEnd = today0 + 7 * 86400000;
  const buckets = { overdue: [], today: [], tomorrow: [], week: [], later: [] };
  sortedActive.forEach((e) => {
    if (e.datetime < now) buckets.overdue.push(e);
    else if (e.datetime < tomorrow0) buckets.today.push(e);
    else if (e.datetime < dayAfter) buckets.tomorrow.push(e);
    else if (e.datetime < weekEnd) buckets.week.push(e);
    else buckets.later.push(e);
  });
  const sections = [
    { title: "⚠️ Überfällig", data: buckets.overdue }, { title: "Heute", data: buckets.today },
    { title: "Morgen", data: buckets.tomorrow }, { title: "Diese Woche", data: buckets.week },
    { title: "Später", data: buckets.later }, { title: "✓ Erledigt", data: doneList },
  ].filter((s) => s.data.length > 0);

  const nextEv = sortedActive.filter((e) => e.datetime - now > 0)[0];
  let flatIndex = 0;

  const orbY1 = float1.interpolate({ inputRange: [0, 1], outputRange: [0, -40] });
  const orbY2 = float2.interpolate({ inputRange: [0, 1], outputRange: [0, 45] });
  const orbY3 = float3.interpolate({ inputRange: [0, 1], outputRange: [0, -30] });
  const headerY = headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] });
  const heroGlow = heroPulse.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] });
  const introOpacity = intro.interpolate({ inputRange: [0, 1, 1.6, 2], outputRange: [1, 1, 1, 0] });
  const introTitleOpacity = intro.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] });
  const introScale = intro.interpolate({ inputRange: [0, 1, 2], outputRange: [0.7, 1, 1.15] });
  const alarmBell = alarmPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] });
  const alarmRing = alarmPulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.8] });

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <StatusBar style="light" />

      <Animated.View style={[styles.orb, { backgroundColor: theme.orbs[0], top: -50, left: -60, transform: [{ translateY: orbY1 }] }]} />
      <Animated.View style={[styles.orb, { backgroundColor: theme.orbs[2], bottom: 20, right: -70, transform: [{ translateY: orbY2 }] }]} />
      <Animated.View style={[styles.orb, { backgroundColor: theme.orbs[1], top: 320, right: -80, opacity: 0.25, transform: [{ translateY: orbY3 }] }]} />

      <Animated.View style={[styles.header, { opacity: headerAnim, transform: [{ translateY: headerY }] }]}>
        <View>
          <Text style={[styles.hello, { color: theme.sub }]}>{screen === "home" ? "DEINE AGENDA" : "EINSTELLUNGEN"}</Text>
          <Text style={[styles.bigTitle, { color: theme.text }]}>{screen === "home" ? "Termine" : "Design & mehr"}</Text>
        </View>
        <Tap onPress={() => { haptic(); setScreen(screen === "home" ? "settings" : "home"); }} style={[styles.iconBtn, { borderColor: theme.accent }]}>
          <Text style={{ fontSize: 20 }}>{screen === "home" ? "⚙️" : "🏠"}</Text>
        </Tap>
      </Animated.View>

      {screen === "home" ? (
        <>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
              <StatCard label="ANSTEHEND" value={events.filter((e) => !e.done && e.datetime > now).length} color={theme.accent} theme={theme} />
              <StatCard label="HEUTE" value={events.filter((e) => !e.done && e.datetime >= today0 && e.datetime < tomorrow0).length} color={theme.accent2} theme={theme} />
              <StatCard label="ERLEDIGT" value={events.filter((e) => e.done).length} color="#4ade80" theme={theme} />
            </View>

            <View style={[styles.search, { borderColor: "rgba(255,255,255,0.12)" }]}>
              <Text style={{ fontSize: 16, marginRight: 8 }}>🔍</Text>
              <TextInput value={query} onChangeText={setQuery} placeholder="Termine durchsuchen…" placeholderTextColor="rgba(255,255,255,0.35)" style={{ flex: 1, color: theme.text, fontSize: 15 }} />
              {!!query && <Pressable onPress={() => setQuery("")}><Text style={{ color: theme.sub, fontSize: 16 }}>✕</Text></Pressable>}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} contentContainerStyle={{ gap: 8 }}>
              <Chip label="Alle" active={filterCat === null} onPress={() => setFilterCat(null)} theme={theme} />
              {CATEGORIES.map((c) => (<Chip key={c.id} label={c.emoji + " " + c.name} active={filterCat === c.id} onPress={() => setFilterCat(filterCat === c.id ? null : c.id)} theme={theme} />))}
            </ScrollView>

            {nextEv && (
              <View style={[styles.heroBox, { borderColor: nextEv.color }]}>
                <Animated.View style={[styles.heroGlow, { backgroundColor: nextEv.color, opacity: heroGlow }]} />
                <Text style={{ color: theme.sub, fontSize: 11, letterSpacing: 2, fontWeight: "700" }}>NÄCHSTER TERMIN</Text>
                <Text style={{ color: theme.text, fontSize: 19, fontWeight: "800", marginTop: 3 }}>{nextEv.emoji} {nextEv.title}</Text>
                <Text style={{ color: nextEv.color, fontSize: 30, fontWeight: "900", marginTop: 2 }}>{fmtCountdown(nextEv.datetime - now)}</Text>
                <Text style={{ color: theme.sub, fontSize: 13, marginTop: 2 }}>{fmtDate(nextEv.datetime, use24h)}</Text>
              </View>
            )}

            {sections.length === 0 && (
              <View style={styles.empty}>
                <Text style={{ fontSize: 60 }}>🗓️</Text>
                <Text style={{ color: theme.text, fontSize: 18, fontWeight: "800", marginTop: 12 }}>{query || filterCat ? "Nichts gefunden" : "Noch keine Termine"}</Text>
                <Text style={{ color: theme.sub, fontSize: 14, marginTop: 6, textAlign: "center" }}>{query || filterCat ? "Ändere Suche oder Filter." : "Tippe unten auf +, um zu starten."}</Text>
              </View>
            )}

            {sections.map((sec) => (
              <View key={sec.title} style={{ marginBottom: 6 }}>
                <Text style={[styles.sectionHead, { color: theme.sub }]}>{sec.title} · {sec.data.length}</Text>
                {sec.data.map((ev) => { const idx = flatIndex++; return (
                  <EventCard key={ev.id} ev={ev} index={idx} now={now} use24h={use24h} theme={theme} onEdit={openEdit} onDelete={remove} onToggle={toggleDone} />
                ); })}
              </View>
            ))}
          </ScrollView>

          <Tap onPress={openAdd} style={[styles.fab, { backgroundColor: theme.accent, shadowColor: theme.accent }]}>
            <Text style={{ color: "#0b1026", fontSize: 32, fontWeight: "300", marginTop: -2 }}>+</Text>
          </Tap>
        </>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
          <Text style={[styles.sectionLabel, { color: theme.sub }]}>DESIGN</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {THEMES.map((t) => (
              <Tap key={t.id} onPress={() => { haptic(); setThemeId(t.id); }} style={[styles.themeCard, { backgroundColor: t.bg, borderColor: t.id === themeId ? t.accent : "rgba(255,255,255,0.12)", borderWidth: t.id === themeId ? 2 : 1 }]}>
                <View style={{ flexDirection: "row", marginBottom: 10 }}>
                  {t.orbs.map((c, i) => (<View key={i} style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: c, marginRight: -6 }} />))}
                </View>
                <Text style={{ color: t.text, fontWeight: "800" }}>{t.name}</Text>
                {t.id === themeId && <Text style={{ color: t.accent, fontSize: 12, marginTop: 2 }}>✓ Aktiv</Text>}
              </Tap>
            ))}
          </View>

          <Text style={[styles.sectionLabel, { color: theme.sub, marginTop: 28 }]}>⏰ ALARM</Text>
          <View style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)" }]}>
            <Text style={{ color: theme.text, fontSize: 15, fontWeight: "600" }}>Alarm aktiviert</Text>
            <Switch value={alarmEnabled} onValueChange={(v) => { haptic(); setAlarmEnabled(v); }} trackColor={{ true: theme.accent, false: "#333" }} />
          </View>
          <View style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)" }]}>
            <Text style={{ color: theme.text, fontSize: 15, fontWeight: "600" }}>Vibration</Text>
            <Switch value={vibrationOn} onValueChange={(v) => { haptic(); setVibrationOn(v); }} trackColor={{ true: theme.accent, false: "#333" }} />
          </View>

          <Text style={{ color: theme.sub, fontSize: 12, fontWeight: "700", letterSpacing: 1, marginTop: 14, marginBottom: 8 }}>SOUND (zum Vorhören antippen ▶)</Text>
          {ALARM_SOUNDS.map((s) => (
            <Tap key={s.id} onPress={() => { setAlarmSound(s.id); previewSound(s); }} style={[styles.settingRow, { borderColor: alarmSound === s.id ? theme.accent : "rgba(255,255,255,0.12)", borderWidth: alarmSound === s.id ? 2 : 1 }]}>
              <Text style={{ color: theme.text, fontSize: 15, fontWeight: "600" }}>▶  {s.name}</Text>
              <Text style={{ color: alarmSound === s.id ? theme.accent : theme.sub, fontSize: 14, fontWeight: "800" }}>{alarmSound === s.id ? "✓ Gewählt" : "Wählen"}</Text>
            </Tap>
          ))}

          <Text style={{ color: theme.sub, fontSize: 12, fontWeight: "700", letterSpacing: 1, marginTop: 14, marginBottom: 8 }}>LAUTSTÄRKE</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {VOLUMES.map((vl) => (<Chip key={vl.label} label={vl.label} active={alarmVolume === vl.v} onPress={() => { setAlarmVolume(vl.v); }} theme={theme} />))}
          </View>

          <Text style={[styles.sectionLabel, { color: theme.sub, marginTop: 28 }]}>ALLGEMEIN</Text>
          <View style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)" }]}>
            <Text style={{ color: theme.text, fontSize: 15, fontWeight: "600" }}>24-Stunden-Format</Text>
            <Switch value={use24h} onValueChange={(v) => { haptic(); setUse24h(v); }} trackColor={{ true: theme.accent, false: "#333" }} />
          </View>

          <Text style={[styles.sectionLabel, { color: theme.sub, marginTop: 28 }]}>STATISTIK</Text>
          <View style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)" }]}><Text style={{ color: theme.sub, fontSize: 14 }}>Termine gesamt</Text><Text style={{ color: theme.text, fontSize: 18, fontWeight: "800" }}>{events.length}</Text></View>
          <View style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)" }]}><Text style={{ color: theme.sub, fontSize: 14 }}>Erledigt</Text><Text style={{ color: theme.text, fontSize: 18, fontWeight: "800" }}>{events.filter((e) => e.done).length}</Text></View>
          {CATEGORIES.map((c) => { const n = events.filter((e) => e.category === c.id).length; if (!n) return null; return (
            <View key={c.id} style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)" }]}><Text style={{ color: theme.sub, fontSize: 14 }}>{c.emoji} {c.name}</Text><Text style={{ color: c.color, fontSize: 16, fontWeight: "800" }}>{n}</Text></View>
          ); })}

          <Tap onPress={() => { haptic("warn"); setEvents([]); }} style={[styles.dangerBtn]}><Text style={{ color: "#f87171", fontWeight: "700" }}>Alle Termine löschen</Text></Tap>
          <Text style={{ color: theme.sub, textAlign: "center", marginTop: 24, fontSize: 12 }}>AGENDA · React Native · gebaut auf Windows</Text>
        </ScrollView>
      )}

      {/* Modal */}
      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalWrap}>
          <View style={[styles.modal, { backgroundColor: "#11152b" }]}>
            <View style={styles.modalHandle} />
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={[styles.modalTitle, { color: theme.text }]}>{editId ? "Termin bearbeiten" : "Neuer Termin"}</Text>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>NAME</Text>
              <TextInput value={fTitle} onChangeText={setFTitle} placeholder="z. B. Fahrschule" placeholderTextColor="rgba(255,255,255,0.3)" style={[styles.input, { color: theme.text }]} />

              <Text style={[styles.inputLabel, { color: theme.sub }]}>BESCHREIBUNG</Text>
              <TextInput value={fDesc} onChangeText={setFDesc} placeholder="Notizen (optional)" placeholderTextColor="rgba(255,255,255,0.3)" style={[styles.input, { color: theme.text, height: 66, textAlignVertical: "top" }]} multiline />

              <Text style={[styles.inputLabel, { color: theme.sub }]}>KATEGORIE</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {CATEGORIES.map((c) => (<Chip key={c.id} label={c.emoji + " " + c.name} active={fCat === c.id} onPress={() => { setFCat(c.id); setFColor(c.color); setFEmoji(c.emoji); }} theme={theme} />))}
              </View>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>EMOJI</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
                {EMOJIS.map((em) => (<Tap key={em} onPress={() => setFEmoji(em)} style={[styles.emojiBtn, { borderColor: fEmoji === em ? theme.accent : "transparent", backgroundColor: fEmoji === em ? "rgba(255,255,255,0.1)" : "transparent" }]}><Text style={{ fontSize: 24 }}>{em}</Text></Tap>))}
              </ScrollView>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>FARBE</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {EVENT_COLORS.map((c) => (<Pressable key={c} onPress={() => setFColor(c)}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: fColor === c ? 3 : 0, borderColor: "#fff" }} /></Pressable>))}
              </View>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>DATUM & UHRZEIT</Text>
              <Tap onPress={() => setShowPicker((s) => !s)} style={[styles.input, { justifyContent: "center" }]}><Text style={{ color: theme.accent, fontWeight: "700" }}>{fmtDate(fDate.getTime(), use24h)}</Text></Tap>
              {showPicker && (
                <DateTimePicker value={fDate} mode="datetime" display={Platform.OS === "ios" ? "spinner" : "default"} themeVariant="dark" onChange={(e, d) => { if (d) setFDate(d); if (Platform.OS !== "ios") setShowPicker(false); }} style={{ alignSelf: "stretch" }} />
              )}

              <View style={[styles.settingRow, { borderColor: "rgba(255,255,255,0.12)", marginTop: 16 }]}>
                <Text style={{ color: theme.text, fontSize: 15, fontWeight: "700" }}>⏰ Lauter Alarm</Text>
                <Switch value={fAlarm} onValueChange={setFAlarm} trackColor={{ true: theme.accent, false: "#333" }} />
              </View>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>WIEDERHOLUNG</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {RECUR.map((r) => (<Chip key={r.v} label={r.label} active={fRecur === r.v} onPress={() => setFRecur(r.v)} theme={theme} />))}
              </View>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>ERINNERUNG (Benachrichtigung)</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {REMINDERS.map((r) => (<Chip key={r.label} label={r.label} active={fReminder === r.m} onPress={() => setFReminder(r.m)} theme={theme} />))}
              </View>

              <Text style={[styles.inputLabel, { color: theme.sub }]}>PRIORITÄT</Text>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 20 }}>
                <Chip label="Normal" active={fPrio === "normal"} onPress={() => setFPrio("normal")} theme={theme} />
                <Chip label="🔥 Wichtig" active={fPrio === "high"} onPress={() => setFPrio("high")} theme={theme} />
              </View>

              <Tap onPress={save} style={[styles.saveBtn, { backgroundColor: theme.accent }]}><Text style={{ color: "#0b1026", fontWeight: "900", fontSize: 16 }}>{editId ? "Speichern" : "Termin anlegen"}</Text></Tap>
              <Pressable onPress={() => setModalOpen(false)} style={{ paddingVertical: 14, alignItems: "center" }}><Text style={{ color: theme.sub }}>Abbrechen</Text></Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {confettiKey > 0 && <Confetti trigger={confettiKey} theme={theme} />}

      {/* Alarm-Vollbild */}
      {currentAlarm && (
        <View style={[styles.alarmOverlay, { backgroundColor: theme.bg }]}>
          <Animated.View style={[styles.alarmRing, { borderColor: currentAlarm.color, opacity: alarmRing, transform: [{ scale: alarmBell }] }]} />
          <Animated.Text style={{ fontSize: 90, transform: [{ scale: alarmBell }] }}>{currentAlarm.emoji}</Animated.Text>
          <Text style={{ color: theme.accent, fontSize: 13, letterSpacing: 4, fontWeight: "800", marginTop: 20 }}>⏰ TERMIN JETZT</Text>
          <Text style={{ color: theme.text, fontSize: 30, fontWeight: "900", marginTop: 8, textAlign: "center", paddingHorizontal: 30 }}>{currentAlarm.title}</Text>
          {!!currentAlarm.description && <Text style={{ color: theme.sub, fontSize: 15, marginTop: 10, textAlign: "center", paddingHorizontal: 40 }}>{currentAlarm.description}</Text>}
          <Text style={{ color: theme.sub, fontSize: 15, marginTop: 10 }}>{fmtDate(currentAlarm.datetime, use24h)}</Text>
          <View style={{ flexDirection: "row", gap: 14, marginTop: 50 }}>
            <Tap onPress={snoozeAlarm} style={[styles.alarmBtn, { backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }]}><Text style={{ color: theme.text, fontWeight: "800", fontSize: 16 }}>😴 5 Min</Text></Tap>
            <Tap onPress={dismissAlarm} style={[styles.alarmBtn, { backgroundColor: theme.accent }]}><Text style={{ color: "#0b1026", fontWeight: "900", fontSize: 16 }}>Stopp</Text></Tap>
          </View>
        </View>
      )}

      {showIntro && (
        <Animated.View style={[styles.introOverlay, { backgroundColor: theme.bg, opacity: introOpacity }]} pointerEvents="none">
          <Animated.Text style={{ fontSize: 48, fontWeight: "900", color: theme.text, letterSpacing: 10, opacity: introTitleOpacity, transform: [{ scale: introScale }] }}>AGENDA</Animated.Text>
          <Animated.Text style={{ fontSize: 14, color: theme.accent, letterSpacing: 4, marginTop: 8, opacity: introTitleOpacity }}>DEINE ZUKUNFT, GEPLANT</Animated.Text>
        </Animated.View>
      )}
    </View>
  );
}

/* ============================ Styles ============================ */

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 60, paddingHorizontal: 20 },
  orb: { position: "absolute", width: 230, height: 230, borderRadius: 115, opacity: 0.4 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  hello: { fontSize: 12, letterSpacing: 3, fontWeight: "700" },
  bigTitle: { fontSize: 34, fontWeight: "900", marginTop: 2 },
  iconBtn: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.05)" },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 18, paddingVertical: 14, alignItems: "center", backgroundColor: "rgba(255,255,255,0.05)" },
  search: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14, backgroundColor: "rgba(255,255,255,0.05)" },
  heroBox: { borderWidth: 1, borderRadius: 24, padding: 20, marginBottom: 20, backgroundColor: "rgba(255,255,255,0.06)", overflow: "hidden" },
  heroGlow: { position: "absolute", width: 180, height: 180, borderRadius: 90, top: -60, right: -40 },
  sectionHead: { fontSize: 13, fontWeight: "800", letterSpacing: 1, marginBottom: 10, marginTop: 8 },
  card: { flexDirection: "row", borderWidth: 1, borderRadius: 20, padding: 14, marginBottom: 12, backgroundColor: "rgba(255,255,255,0.06)", alignItems: "center" },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center", marginRight: 4 },
  cardStripe: { width: 4, alignSelf: "stretch", borderRadius: 3, marginLeft: 8 },
  cardTitle: { fontSize: 16, fontWeight: "800", maxWidth: width * 0.42 },
  cardDesc: { fontSize: 13, marginBottom: 2 },
  cardDate: { fontSize: 12, fontWeight: "600" },
  catTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, marginRight: 8 },
  countdownPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, marginBottom: 10 },
  deleteBtn: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.06)" },
  empty: { alignItems: "center", marginTop: 60, marginBottom: 40 },
  fab: { position: "absolute", bottom: 36, right: 24, width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  sectionLabel: { fontSize: 12, letterSpacing: 2, fontWeight: "700", marginBottom: 12, marginTop: 8 },
  themeCard: { width: (width - 52) / 2, borderRadius: 20, padding: 16 },
  settingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 10, backgroundColor: "rgba(255,255,255,0.04)" },
  dangerBtn: { borderWidth: 1, borderColor: "#f87171", borderRadius: 16, paddingVertical: 15, alignItems: "center", marginTop: 20, backgroundColor: "rgba(248,113,113,0.08)" },
  modalWrap: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  modal: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, maxHeight: "92%" },
  modalHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.25)", alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 24, fontWeight: "900", marginBottom: 14 },
  inputLabel: { fontSize: 11, letterSpacing: 2, fontWeight: "700", marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" },
  emojiBtn: { width: 46, height: 46, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center", marginRight: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14, borderWidth: 1 },
  saveBtn: { borderRadius: 16, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  confetti: { position: "absolute", top: "32%", left: "50%", width: 0, height: 0 },
  introOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", zIndex: 100 },
  alarmOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", zIndex: 200 },
  alarmRing: { position: "absolute", width: 240, height: 240, borderRadius: 120, borderWidth: 3 },
  alarmBtn: { paddingVertical: 18, paddingHorizontal: 40, borderRadius: 20 },
});
