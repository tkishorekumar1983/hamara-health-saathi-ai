import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Droplets,
  HeartPulse,
  Languages,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { HealthSaathiAuthPanel } from "@/components/HealthSaathiAuthPanel";
import { VisitSummaryPanel } from "@/components/VisitSummaryPanel";
import { supabase } from "@/integrations/supabase/client";
import {
  createBrowserRecognition,
  getBrowserSpeechAvailability,
  speakInBrowser,
  type BrowserSpeechAvailability,
} from "@/lib/browser-speech";
import {
  beginMeasurement,
  continueMeasurement,
  parseBloodGlucoseRequest,
  type HealthLanguage,
  type MeasurementWorkflow,
} from "@/lib/health/workflow";
import {
  listHealthRecords,
  saveHealthRecord,
  type HealthRecord,
} from "@/lib/health/repository";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HealthSaathi | Voice-first blood sugar records" },
      {
        name: "description",
        content:
          "Record blood sugar readings in Telugu, Hindi, or English with a clear confirmation before saving.",
      },
      { property: "og:title", content: "HealthSaathi | Voice-first blood sugar records" },
      {
        property: "og:description",
        content: "A simple, multilingual way to keep track of your blood sugar readings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Message = { id: number; role: "assistant" | "user"; text: string };
type Copy = {
  tagline: string;
  welcome: string;
  welcomeDescription: string;
  selectLanguage: string;
  assistantTitle: string;
  assistantDescription: string;
  microphoneConsent: string;
  microphoneNote: string;
  languageSupportNote: string;
  listening: string;
  requesting: string;
  speaking: string;
  ready: string;
  startListening: string;
  stopListening: string;
  transcript: string;
  example: string;
  exampleText: string;
  conversation: string;
  inputPlaceholder: string;
  send: string;
  greeting: string;
  noIntent: string;
  noRecognition: string;
  noVoice: string;
  permissionError: string;
  audioError: string;
  silenceError: string;
  languageError: string;
  genericVoiceError: string;
  dashboardTitle: string;
  dashboardDescription: string;
  patientName: string;
  age: string;
  gender: string;
  selectGender: string;
  female: string;
  male: string;
  otherGender: string;
  preferNotToSay: string;
  mobile: string;
  confirmPassword: string;
  invalidField: string;
  passwordMismatch: string;
  passwordHint: string;
  namePlaceholder: string;
  preferredLanguage: string;
  countLabel: string;
  latestLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  fasting: string;
  postMeal: string;
  recordedAt: string;
  safetyTitle: string;
  safetyDescription: string;
  privacyTitle: string;
  privacyDescription: string;
  privateAccount: string;
  voiceUnavailable: string;
  accountTitle: string;
  accountDescription: string;
  loadingAccount: string;
  signedInAs: string;
  signOut: string;
  email: string;
  password: string;
  signIn: string;
  signUp: string;
  createAccount: string;
  haveAccount: string;
  forgotPassword: string;
  sendResetLink: string;
  backToSignIn: string;
  google: string;
  checkEmail: string;
  resetSent: string;
  authError: string;
  signInToSave: string;
  saveError: string;
  recordsLoadError: string;
  loadingRecords: string;
};

const languageOptions: { value: HealthLanguage; label: string; native: string }[] = [
  { value: "te-IN", label: "Telugu", native: "తెలుగు" },
  { value: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { value: "en-IN", label: "English", native: "English" },
];

const copyByLanguage: Record<HealthLanguage, Copy> = {
  "en-IN": {
    tagline: "Your Health, Your Language, Your Saathi.",
    welcome: "Namaste! Welcome to HealthSaathi.",
    welcomeDescription: "A calmer way to keep your health readings in one place.",
    selectLanguage: "Language",
    assistantTitle: "Talk through a reading",
    assistantDescription: "Start with a blood sugar reading. I’ll check the details before saving.",
    microphoneConsent: "I agree to use my browser microphone for this session.",
    microphoneNote: "Microphone access is requested only when you start speaking.",
    languageSupportNote: "Voice recognition varies by browser and language. Telugu recognition hasn’t been verified.",
    listening: "Listening now",
    requesting: "Waiting for microphone access…",
    speaking: "Speaking",
    ready: "Ready when you are",
    startListening: "Start speaking",
    stopListening: "Stop listening",
    transcript: "Recognized speech",
    example: "Try saying",
    exampleText: "“My blood sugar is 180. Please record it.”",
    conversation: "Conversation",
    inputPlaceholder: "Or type what you’d like to record…",
    send: "Send message",
    greeting:
      "Hi, I’m Saathi. Tell me a blood sugar reading you’d like to record. I’ll ask about meal timing and units, then confirm it with you.",
    noIntent:
      "I can record a blood sugar reading. Tell me the number—for example, “My blood sugar is 180.”",
    noRecognition: "Speech recognition isn’t available in this browser. You can type your reading below.",
    noVoice: "Spoken replies aren’t available for this language in your browser; replies remain on screen.",
    permissionError: "Microphone access was not allowed. Check your browser permission or type instead.",
    audioError: "No microphone was found. Connect one or type your reading instead.",
    silenceError: "I didn’t catch that. Please try again or type your answer.",
    languageError: "Speech recognition for this language isn’t supported by your browser. You can type instead.",
    genericVoiceError: "Voice recognition stopped unexpectedly. Please try again or type your answer.",
    dashboardTitle: "Your health record",
    dashboardDescription: "Your recent saved readings",
    patientName: "Patient name",
    age: "Age (years)",
    gender: "Gender",
    selectGender: "Select gender",
    female: "Female",
    male: "Male",
    otherGender: "Other",
    preferNotToSay: "Prefer not to say",
    mobile: "Mobile number",
    confirmPassword: "Confirm password",
    invalidField: "Please enter a valid value for this field.",
    passwordMismatch: "Passwords do not match.",
    passwordHint: "At least 6 characters.",
    namePlaceholder: "Enter patient name",
    preferredLanguage: "Preferred language",
    countLabel: "Readings saved",
    latestLabel: "Latest reading",
    emptyTitle: "No readings yet",
    emptyDescription: "Your confirmed readings will appear here.",
    fasting: "Fasting",
    postMeal: "After a meal",
    recordedAt: "Recorded",
    safetyTitle: "Health, handled carefully",
    safetyDescription: "HealthSaathi organizes readings only. It doesn’t diagnose or recommend medicines.",
    privacyTitle: "Your privacy",
    privacyDescription:
      "Speech recognition is provided by your browser. Confirmed readings and signup details save to your account; unfinished conversation text, the name entered above, and language stay only in this page session.",
    privateAccount: "Private account",
    voiceUnavailable: "Voice unavailable",
    accountTitle: "Keep readings in your account",
    accountDescription: "Sign in to save confirmed readings privately and see them after refresh.",
    loadingAccount: "Checking your account…",
    signedInAs: "Signed in as",
    signOut: "Sign out",
    email: "Email ID",
    password: "Password",
    signIn: "Sign in",
    signUp: "Create an account",
    createAccount: "Create account",
    haveAccount: "Already have an account? Sign in",
    forgotPassword: "Forgot password?",
    sendResetLink: "Send reset link",
    backToSignIn: "Back to sign in",
    google: "Continue with Google",
    checkEmail: "Check your email to confirm your account, then return to sign in.",
    resetSent: "If this email has an account, a password reset link is on its way.",
    authError: "We couldn't complete that account action. Check your details and try again.",
    signInToSave: "This reading wasn't saved. Sign in, then enter it again and confirm.",
    saveError: "I couldn't save that reading. It wasn't saved. Say yes again to retry, or no to cancel.",
    recordsLoadError: "Your saved readings couldn't be loaded. Please try again.",
    loadingRecords: "Loading your saved readings…",
  },
  "hi-IN": {
    tagline: "आपका स्वास्थ्य, आपकी भाषा, आपका साथी।",
    welcome: "नमस्ते! HealthSaathi में आपका स्वागत है।",
    welcomeDescription: "अपनी स्वास्थ्य रीडिंग को एक जगह रखने का आसान तरीका।",
    selectLanguage: "भाषा",
    assistantTitle: "रीडिंग बताएं",
    assistantDescription: "ब्लड शुगर रीडिंग बताएं। सेव करने से पहले मैं जानकारी की पुष्टि करूंगा।",
    microphoneConsent: "मैं इस सत्र के लिए अपने ब्राउज़र का माइक्रोफ़ोन इस्तेमाल करने की सहमति देता/देती हूँ।",
    microphoneNote: "बोलना शुरू करने पर ही माइक्रोफ़ोन की अनुमति मांगी जाएगी।",
    languageSupportNote: "आवाज़ पहचान ब्राउज़र और भाषा पर निर्भर करती है। तेलुगु पहचान की अभी पुष्टि नहीं हुई है।",
    listening: "सुन रहा है",
    requesting: "माइक्रोफ़ोन की अनुमति का इंतज़ार…",
    speaking: "बोल रहा है",
    ready: "जब आप तैयार हों",
    startListening: "बोलना शुरू करें",
    stopListening: "सुनना रोकें",
    transcript: "पहचानी गई आवाज़",
    example: "ऐसे कहें",
    exampleText: "“मेरा ब्लड शुगर 180 है। इसे दर्ज करें।”",
    conversation: "बातचीत",
    inputPlaceholder: "या जो दर्ज करना है, वह लिखें…",
    send: "संदेश भेजें",
    greeting:
      "नमस्ते, मैं साथी हूँ। अपनी ब्लड शुगर रीडिंग बताएं। मैं खाने के समय और इकाई के बारे में पूछकर, सेव करने से पहले पुष्टि करूंगा।",
    noIntent: "मैं ब्लड शुगर रीडिंग दर्ज कर सकता हूँ। संख्या बताएं, जैसे “मेरा ब्लड शुगर 180 है।”",
    noRecognition: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। आप नीचे रीडिंग लिख सकते हैं।",
    noVoice: "इस ब्राउज़र में इस भाषा के लिए आवाज़ उपलब्ध नहीं है; जवाब स्क्रीन पर दिखेंगे।",
    permissionError: "माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र की अनुमति जांचें या लिखकर बताएं।",
    audioError: "माइक्रोफ़ोन नहीं मिला। कनेक्ट करें या रीडिंग लिखें।",
    silenceError: "मैं सुन नहीं पाया। फिर कोशिश करें या अपना जवाब लिखें।",
    languageError: "आपका ब्राउज़र इस भाषा की आवाज़ पहचान नहीं कर सकता। आप लिखकर जवाब दे सकते हैं।",
    genericVoiceError: "आवाज़ पहचान रुक गई। फिर कोशिश करें या जवाब लिखें।",
    dashboardTitle: "आपका स्वास्थ्य रिकॉर्ड",
    dashboardDescription: "आपकी हाल की सेव की गई रीडिंग",
    patientName: "रोगी का नाम",
    age: "आयु (वर्ष)",
    gender: "लिंग",
    selectGender: "लिंग चुनें",
    female: "महिला",
    male: "पुरुष",
    otherGender: "अन्य",
    preferNotToSay: "बताना नहीं चाहते",
    mobile: "मोबाइल नंबर",
    confirmPassword: "पासवर्ड की पुष्टि करें",
    invalidField: "इस फ़ील्ड में सही जानकारी दर्ज करें।",
    passwordMismatch: "पासवर्ड मेल नहीं खाते।",
    passwordHint: "कम से कम 6 अक्षर।",
    namePlaceholder: "रोगी का नाम लिखें",
    preferredLanguage: "पसंदीदा भाषा",
    countLabel: "सेव की गई रीडिंग",
    latestLabel: "नवीनतम रीडिंग",
    emptyTitle: "अभी कोई रीडिंग नहीं",
    emptyDescription: "आपकी पुष्टि की गई रीडिंग यहाँ दिखेंगी।",
    fasting: "खाली पेट",
    postMeal: "खाने के बाद",
    recordedAt: "दर्ज किया",
    safetyTitle: "स्वास्थ्य जानकारी सावधानी से",
    safetyDescription: "HealthSaathi केवल रीडिंग व्यवस्थित करता है। यह बीमारी का पता या दवा की सलाह नहीं देता।",
    privacyTitle: "आपकी गोपनीयता",
    privacyDescription:
      "आवाज़ पहचान आपके ब्राउज़र की सेवा से होती है। पुष्टि की गई रीडिंग और खाता बनाते समय दी गई जानकारी खाते में सेव होती है; अधूरी बातचीत, ऊपर दर्ज नाम और भाषा केवल इस पेज सत्र में रहते हैं।",
    privateAccount: "निजी खाता",
    voiceUnavailable: "आवाज़ उपलब्ध नहीं",
    accountTitle: "रीडिंग अपने खाते में रखें",
    accountDescription: "पुष्टि की गई रीडिंग निजी तौर पर सेव करने और बाद में देखने के लिए साइन इन करें।",
    loadingAccount: "आपका खाता जांच रहे हैं…",
    signedInAs: "साइन इन किया है:",
    signOut: "साइन आउट",
    email: "ईमेल",
    password: "पासवर्ड",
    signIn: "साइन इन",
    signUp: "खाता बनाएं",
    createAccount: "खाता बनाएं",
    haveAccount: "पहले से खाता है? साइन इन करें",
    forgotPassword: "पासवर्ड भूल गए?",
    sendResetLink: "रीसेट लिंक भेजें",
    backToSignIn: "साइन इन पर वापस जाएं",
    google: "Google से जारी रखें",
    checkEmail: "खाते की पुष्टि के लिए ईमेल देखें, फिर साइन इन करें।",
    resetSent: "यदि इस ईमेल का खाता है, तो पासवर्ड रीसेट लिंक भेज दी गई है।",
    authError: "खाते का यह काम पूरा नहीं हुआ। जानकारी जांचें और फिर कोशिश करें।",
    signInToSave: "यह रीडिंग सेव नहीं हुई। साइन इन के बाद इसे फिर दर्ज करें और पुष्टि करें।",
    saveError: "रीडिंग सेव नहीं हुई। फिर कोशिश के लिए हाँ या रद्द करने के लिए नहीं कहें।",
    recordsLoadError: "सेव की गई रीडिंग लोड नहीं हुईं। फिर कोशिश करें।",
    loadingRecords: "आपकी सेव की गई रीडिंग लोड हो रही हैं…",
  },
  "te-IN": {
    tagline: "మీ ఆరోగ్యం, మీ భాష, మీ సాథి.",
    welcome: "నమస్తే! HealthSaathiకి స్వాగతం.",
    welcomeDescription: "మీ ఆరోగ్య రీడింగ్‌లను ఒకచోట ఉంచే సులభమైన మార్గం.",
    selectLanguage: "భాష",
    assistantTitle: "రీడింగ్ గురించి మాట్లాడండి",
    assistantDescription: "రక్తంలో చక్కెర రీడింగ్ చెప్పండి. సేవ్ చేసే ముందు వివరాలను నిర్ధారిస్తాను.",
    microphoneConsent: "ఈ సెషన్ కోసం నా బ్రౌజర్ మైక్రోఫోన్‌ను ఉపయోగించడానికి నేను అంగీకరిస్తున్నాను.",
    microphoneNote: "మీరు మాట్లాడటం ప్రారంభించినప్పుడే మైక్రోఫోన్ అనుమతి అడుగుతుంది.",
    languageSupportNote: "మాటల గుర్తింపు బ్రౌజర్, భాషపై ఆధారపడి ఉంటుంది. తెలుగు గుర్తింపు ఇంకా ధృవీకరించబడలేదు.",
    listening: "వింటున్నాను",
    requesting: "మైక్రోఫోన్ అనుమతి కోసం వేచి ఉంది…",
    speaking: "మాట్లాడుతోంది",
    ready: "మీరు సిద్ధమైనప్పుడు",
    startListening: "మాట్లాడటం ప్రారంభించండి",
    stopListening: "వినడం ఆపండి",
    transcript: "గుర్తించిన మాటలు",
    example: "ఇలా చెప్పండి",
    exampleText: "“నా రక్తంలో చక్కెర 180. దయచేసి నమోదు చేయండి.”",
    conversation: "సంభాషణ",
    inputPlaceholder: "లేదా నమోదు చేయాలనుకున్నది టైప్ చేయండి…",
    send: "సందేశం పంపండి",
    greeting:
      "నమస్తే, నేను సాథి. నమోదు చేయాలనుకున్న రక్తంలో చక్కెర రీడింగ్ చెప్పండి. భోజన సమయం, యూనిట్ అడిగి, సేవ్ చేసే ముందు నిర్ధారిస్తాను.",
    noIntent: "రక్తంలో చక్కెర రీడింగ్‌ను నమోదు చేయగలను. సంఖ్య చెప్పండి, ఉదాహరణకు “నా రక్తంలో చక్కెర 180.”",
    noRecognition: "ఈ బ్రౌజర్‌లో మాటల గుర్తింపు అందుబాటులో లేదు. క్రింద మీ రీడింగ్ టైప్ చేయండి.",
    noVoice: "ఈ బ్రౌజర్‌లో ఈ భాషకు మాటల సమాధానం అందుబాటులో లేదు; సమాధానాలు తెరపై కనిపిస్తాయి.",
    permissionError: "మైక్రోఫోన్ అనుమతి లేదు. బ్రౌజర్ అనుమతులను తనిఖీ చేయండి లేదా టైప్ చేయండి.",
    audioError: "మైక్రోఫోన్ కనబడలేదు. దాన్ని కనెక్ట్ చేయండి లేదా రీడింగ్ టైప్ చేయండి.",
    silenceError: "మీ మాటలు వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా సమాధానం టైప్ చేయండి.",
    languageError: "ఈ భాషలో మాటల గుర్తింపును మీ బ్రౌజర్ మద్దతు ఇవ్వదు. టైప్ చేసి కొనసాగించండి.",
    genericVoiceError: "మాటల గుర్తింపు ఆగిపోయింది. మళ్లీ ప్రయత్నించండి లేదా సమాధానం టైప్ చేయండి.",
    dashboardTitle: "మీ ఆరోగ్య రికార్డు",
    dashboardDescription: "మీ ఇటీవలి సేవ్ చేసిన రీడింగ్‌లు",
    patientName: "రోగి పేరు",
    age: "వయస్సు (సంవత్సరాలు)",
    gender: "లింగం",
    selectGender: "లింగం ఎంచుకోండి",
    female: "స్త్రీ",
    male: "పురుషుడు",
    otherGender: "ఇతర",
    preferNotToSay: "చెప్పడానికి ఇష్టపడను",
    mobile: "మొబైల్ నంబర్",
    confirmPassword: "పాస్‌వర్డ్ నిర్ధారించండి",
    invalidField: "ఈ ఫీల్డ్‌లో సరైన వివరాలు నమోదు చేయండి.",
    passwordMismatch: "పాస్‌వర్డ్‌లు సరిపోలడం లేదు.",
    passwordHint: "కనీసం 6 అక్షరాలు.",
    namePlaceholder: "రోగి పేరు నమోదు చేయండి",
    preferredLanguage: "ఇష్టమైన భాష",
    countLabel: "సేవ్ చేసిన రీడింగ్‌లు",
    latestLabel: "తాజా రీడింగ్",
    emptyTitle: "ఇంకా రీడింగ్‌లు లేవు",
    emptyDescription: "మీరు నిర్ధారించిన రీడింగ్‌లు ఇక్కడ కనిపిస్తాయి.",
    fasting: "ఖాళీ కడుపుతో",
    postMeal: "భోజనం తర్వాత",
    recordedAt: "నమోదు చేసిన సమయం",
    safetyTitle: "ఆరోగ్య సమాచారం జాగ్రత్తగా",
    safetyDescription: "HealthSaathi రీడింగ్‌లను మాత్రమే నిర్వహిస్తుంది. రోగ నిర్ధారణ లేదా మందుల సలహా ఇవ్వదు.",
    privacyTitle: "మీ గోప్యత",
    privacyDescription:
      "మాటల గుర్తింపును మీ బ్రౌజర్ సేవ అందిస్తుంది. నిర్ధారించిన రీడింగ్‌లు, ఖాతా సృష్టించేటప్పుడు ఇచ్చిన వివరాలు ఖాతాలో సేవ్ అవుతాయి; పూర్తికాని సంభాషణ, పైన నమోదు చేసిన పేరు, భాష ఈ పేజీ సెషన్‌లో మాత్రమే ఉంటాయి.",
    privateAccount: "ప్రైవేట్ ఖాతా",
    voiceUnavailable: "మాటల సౌకర్యం లేదు",
    accountTitle: "రీడింగ్‌లను మీ ఖాతాలో ఉంచండి",
    accountDescription: "నిర్ధారించిన రీడింగ్‌లను ప్రైవేట్‌గా సేవ్ చేసి తర్వాత చూడటానికి సైన్ ఇన్ చేయండి.",
    loadingAccount: "మీ ఖాతాను తనిఖీ చేస్తున్నాము…",
    signedInAs: "సైన్ ఇన్ చేసినవారు:",
    signOut: "సైన్ అవుట్",
    email: "ఈమెయిల్",
    password: "పాస్‌వర్డ్",
    signIn: "సైన్ ఇన్",
    signUp: "ఖాతా సృష్టించండి",
    createAccount: "ఖాతా సృష్టించండి",
    haveAccount: "ఇప్పటికే ఖాతా ఉందా? సైన్ ఇన్ చేయండి",
    forgotPassword: "పాస్‌వర్డ్ మర్చిపోయారా?",
    sendResetLink: "రీసెట్ లింక్ పంపండి",
    backToSignIn: "సైన్ ఇన్‌కు తిరిగి వెళ్లండి",
    google: "Googleతో కొనసాగండి",
    checkEmail: "ఖాతాను నిర్ధారించడానికి మీ ఈమెయిల్ చూడండి, తర్వాత సైన్ ఇన్ చేయండి.",
    resetSent: "ఈ ఈమెయిల్‌కు ఖాతా ఉంటే, పాస్‌వర్డ్ రీసెట్ లింక్ పంపబడుతుంది.",
    authError: "ఖాతా చర్య పూర్తి కాలేదు. వివరాలు తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.",
    signInToSave: "ఈ రీడింగ్ సేవ్ కాలేదు. సైన్ ఇన్ చేసిన తర్వాత మళ్లీ నమోదు చేసి నిర్ధారించండి.",
    saveError: "రీడింగ్ సేవ్ కాలేదు. మళ్లీ ప్రయత్నించడానికి అవును లేదా రద్దు చేయడానికి కాదు అని చెప్పండి.",
    recordsLoadError: "సేవ్ చేసిన రీడింగ్‌లు లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.",
    loadingRecords: "మీ సేవ్ చేసిన రీడింగ్‌లు లోడ్ అవుతున్నాయి…",
  },
};

const initialGreeting: Message = {
  id: 1,
  role: "assistant",
  text: copyByLanguage["en-IN"].greeting,
};

export function Index() {
  const [language, setLanguage] = useState<HealthLanguage>("en-IN");
  const [messages, setMessages] = useState<Message[]>([initialGreeting]);
  const [workflow, setWorkflow] = useState<MeasurementWorkflow>({ status: "idle" });
  const [input, setInput] = useState("");
  const [patientName, setPatientName] = useState("");
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [recordCount, setRecordCount] = useState(0);
  const [recordLoading, setRecordLoading] = useState(false);
  const [recordLoadFailed, setRecordLoadFailed] = useState(false);
  const [consented, setConsented] = useState(false);
  const [recognitionState, setRecognitionState] = useState<"idle" | "requesting" | "listening">("idle");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [partialTranscript, setPartialTranscript] = useState("");
  const [voiceNotice, setVoiceNotice] = useState("");
  const [unsupportedLanguage, setUnsupportedLanguage] = useState<HealthLanguage | null>(null);
  const [speechAvailability, setSpeechAvailability] = useState<BrowserSpeechAvailability>({
    recognition: false,
    synthesis: false,
  });
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const nextMessageId = useRef(2);
  const recognitionRef = useRef<ReturnType<typeof createBrowserRecognition>>(null);
  const conversationEndRef = useRef<HTMLDivElement>(null);
  const copy = copyByLanguage[language];
  const isListening = recognitionState === "listening";
  const isRequesting = recognitionState === "requesting";
  const canListen = speechAvailability.recognition && unsupportedLanguage !== language;
  const latestRecord = records[0];

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setAuthUser(session?.user ?? null);
      setAuthLoading(false);
    });

    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      setAuthUser(error ? null : data.user);
      setAuthLoading(false);
    }).catch(() => {
      if (!active) return;
      setAuthUser(null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    if (!authUser) {
      setRecords([]);
      setRecordCount(0);
      setRecordLoading(false);
      setRecordLoadFailed(false);
      return () => {
        active = false;
      };
    }

    setRecordLoading(true);
    setRecordLoadFailed(false);
    void listHealthRecords().then((result) => {
      if (!active) return;
      setRecords(result.records);
      setRecordCount(result.totalCount);
    }).catch(() => {
      if (active) setRecordLoadFailed(true);
    }).finally(() => {
      if (active) setRecordLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, authUser]);

  useEffect(() => {
    const updateAvailability = () => setSpeechAvailability(getBrowserSpeechAvailability(language));
    updateAvailability();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", updateAvailability);
    }
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      if ("speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener("voiceschanged", updateAvailability);
        window.speechSynthesis.cancel();
      }
    };
  }, [language]);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, partialTranscript]);

  const appendMessage = useCallback((role: Message["role"], text: string) => {
    setMessages((current) => [...current, { id: nextMessageId.current, role, text }]);
    nextMessageId.current += 1;
  }, []);

  const respond = useCallback(
    (text: string) => {
      appendMessage("assistant", text);
      const started = speakInBrowser(text, language, {
        onStart: () => {
          setIsSpeaking(true);
          setVoiceNotice("");
        },
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
      if (!started) {
        setIsSpeaking(false);
        if (speechAvailability.synthesis === false) setVoiceNotice(copy.noVoice);
      }
    },
    [appendMessage, copy.noVoice, language, speechAvailability.synthesis],
  );

  const handleUserInput = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      setVoiceNotice("");
      setPartialTranscript("");
      appendMessage("user", text);

      if (workflow.status === "idle") {
        const draft = parseBloodGlucoseRequest(text, language);
        if (!draft) {
          respond(copy.noIntent);
          return;
        }
        const result = beginMeasurement(draft, language);
        setWorkflow(result.workflow);
        respond(result.reply);
        return;
      }

      const result = continueMeasurement(workflow, text, language);
      if (result.confirmed) {
        if (!authUser) {
          setWorkflow(workflow);
          respond(copy.signInToSave);
          return;
        }
        try {
          const saved = await saveHealthRecord(result.confirmed);
          setWorkflow(result.workflow);
          setRecords((current) => [saved, ...current].slice(0, 100));
          setRecordCount((current) => current + 1);
          setRecordLoadFailed(false);
          respond(result.reply);
        } catch {
          setWorkflow(workflow);
          respond(copy.saveError);
        }
        return;
      }
      setWorkflow(result.workflow);
      respond(result.reply);
    },
    [appendMessage, authUser, copy, language, respond, workflow],
  );

  const startListening = useCallback(() => {
    if (!consented) return;
    if (!speechAvailability.recognition || unsupportedLanguage === language) {
      setVoiceNotice(copy.noRecognition);
      return;
    }
    setVoiceNotice("");
    setPartialTranscript("");
    setIsSpeaking(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setRecognitionState("requesting");

    const recognition = createBrowserRecognition(language, {
      onStart: () => setRecognitionState("listening"),
      onEnd: () => {
        setRecognitionState("idle");
        recognitionRef.current = null;
      },
      onError: (error) => {
        setRecognitionState("idle");
        if (error === "language-not-supported") {
          setUnsupportedLanguage(language);
          setVoiceNotice(copy.languageError);
        } else if (error === "not-allowed" || error === "service-not-allowed") {
          setVoiceNotice(copy.permissionError);
        } else if (error === "audio-capture") {
          setVoiceNotice(copy.audioError);
        } else if (error === "no-speech") {
          setVoiceNotice(copy.silenceError);
        } else {
          setVoiceNotice(copy.genericVoiceError);
        }
      },
      onTranscript: (transcript) => { void handleUserInput(transcript); },
      onInterim: setPartialTranscript,
    });

    if (!recognition) {
      setRecognitionState("idle");
      setVoiceNotice(copy.noRecognition);
      return;
    }
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setRecognitionState("idle");
      setVoiceNotice(copy.genericVoiceError);
    }
  }, [consented, copy, handleUserInput, language, speechAvailability.recognition, unsupportedLanguage]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setRecognitionState("idle");
  }, []);

  const submitText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleUserInput(input);
    setInput("");
  };

  const statusText = isRequesting
    ? copy.requesting
    : isListening
      ? copy.listening
      : isSpeaking
        ? copy.speaking
        : copy.ready;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-teal">
              <HeartPulse aria-hidden="true" className="size-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-bold leading-tight">HealthSaathi</span>
              <span className="block text-xs text-muted-foreground">{copy.tagline}</span>
            </span>
          </a>
          <div className="flex items-center gap-3">
            <label htmlFor="language-select" className="sr-only">{copy.selectLanguage}</label>
            <Languages aria-hidden="true" className="size-5 text-teal" />
            <div className="relative">
              <select
                id="language-select"
                aria-label={copy.selectLanguage}
                className="h-11 min-w-36 appearance-none rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm font-medium text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                value={language}
                onChange={(event) => {
                  const nextLanguage = event.target.value as HealthLanguage;
                  setLanguage(nextLanguage);
                  if (messages.length === 1) {
                    setMessages([{ ...initialGreeting, text: copyByLanguage[nextLanguage].greeting }]);
                  }
                }}
              >
                {languageOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.native} · {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-10">
        <section className="mb-8 grid gap-6 border-b border-border pb-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-teal">
              <Activity aria-hidden="true" className="size-4" />
              {copy.tagline}
            </p>
            <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">{copy.welcome}</h1>
            <p className="mt-3 max-w-2xl text-base text-muted-foreground">{copy.welcomeDescription}</p>
          </div>
          <div className="flex items-center gap-2 self-start rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground md:self-end">
            <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-teal" />
            <span>{copy.privateAccount}</span>
          </div>
        </section>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(17rem,0.8fr)] lg:gap-12">
            <section id="assistant" aria-labelledby="assistant-title" className="overflow-hidden rounded-lg border border-border bg-card shadow-panel">
            <div className="border-b border-border px-5 py-5 sm:px-7">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-teal">
                  <Mic aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h2 id="assistant-title" className="text-xl font-semibold">{copy.assistantTitle}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.assistantDescription}</p>
                </div>
              </div>
            </div>

            <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-[minmax(13rem,0.8fr)_minmax(0,1.2fr)]">
              <div className="flex flex-col items-center text-center">
                <div className="mb-5 flex min-h-28 flex-col items-center justify-center gap-2" aria-live="polite">
                  <span className={`inline-flex items-center gap-2 text-sm font-semibold ${isListening ? "text-destructive" : "text-muted-foreground"}`}>
                    {isListening ? <span className="size-2 rounded-full bg-destructive" /> : isSpeaking ? <Volume2 aria-hidden="true" className="size-4 text-teal" /> : <span className="size-2 rounded-full bg-teal" />}
                    {statusText}
                  </span>
                  {partialTranscript ? (
                    <p className="max-w-xs text-sm text-muted-foreground">{partialTranscript}</p>
                  ) : null}
                  {!canListen ? (
                    <p className="max-w-xs text-xs leading-5 text-muted-foreground">{copy.noRecognition}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant={isListening ? "destructive" : "default"}
                  size="voice"
                  className={`voice-control ${isListening ? "voice-listening" : ""}`}
                  disabled={!canListen || !consented || isRequesting}
                  onClick={isListening ? stopListening : startListening}
                  aria-label={isListening ? copy.stopListening : copy.startListening}
                  aria-pressed={isListening}
                  title={!consented ? copy.microphoneConsent : isListening ? copy.stopListening : copy.startListening}
                >
                  {isListening ? <Square aria-hidden="true" className="size-7 fill-current" /> : <Mic aria-hidden="true" className="size-8" />}
                </Button>
                <p className="mt-5 text-base font-semibold">{isListening ? copy.stopListening : copy.startListening}</p>
                <div className="mt-5 flex items-start gap-3 text-left">
                  <Checkbox
                    id="microphone-consent"
                    checked={consented}
                    onCheckedChange={(checked) => setConsented(checked === true)}
                    aria-describedby="microphone-note"
                    className="mt-1"
                  />
                  <label htmlFor="microphone-consent" className="cursor-pointer text-sm leading-5 text-foreground">
                    {copy.microphoneConsent}
                  </label>
                </div>
                <p id="microphone-note" className="mt-2 max-w-xs text-xs leading-5 text-muted-foreground">{copy.microphoneNote}</p>
                <p className="mt-2 max-w-xs text-xs leading-5 text-muted-foreground">{copy.languageSupportNote}</p>
                {!speechAvailability.synthesis && voiceNotice === copy.noVoice ? (
                  <p className="mt-3 flex max-w-xs items-start gap-2 text-xs leading-5 text-muted-foreground">
                    <Volume2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    {copy.noVoice}
                  </p>
                ) : null}
              </div>

              <div className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">{copy.conversation}</h3>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="size-2 rounded-full bg-teal" />
                    {copy.transcript}
                  </span>
                </div>
                <div role="log" aria-label={copy.conversation} aria-live="polite" className="flex h-72 flex-col gap-3 overflow-y-auto rounded-md border border-border bg-surface-soft p-4">
                  {messages.map((message) => (
                    <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                      <p className={`max-w-[92%] whitespace-pre-wrap break-words rounded-md px-3.5 py-2.5 text-sm leading-6 ${message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground"}`}>
                        {message.text}
                      </p>
                    </div>
                  ))}
                  <div ref={conversationEndRef} />
                </div>
                <form onSubmit={submitText} className="mt-3 flex gap-2">
                  <label htmlFor="message-input" className="sr-only">{copy.inputPlaceholder}</label>
                  <input
                    id="message-input"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={copy.inputPlaceholder}
                    className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button type="submit" size="icon" aria-label={copy.send} title={copy.send} disabled={!input.trim()}>
                    <Send aria-hidden="true" className="size-4" />
                  </Button>
                </form>
                {voiceNotice ? (
                  <p role="status" className="mt-3 rounded-md border border-border bg-secondary px-3 py-2 text-sm leading-5 text-secondary-foreground">
                    {voiceNotice}
                  </p>
                ) : null}
                <div className="mt-4 flex items-start gap-2 border-t border-border pt-4 text-sm leading-5 text-muted-foreground">
                  <span className="shrink-0 font-semibold text-foreground">{copy.example}:</span>
                  <span>{copy.exampleText}</span>
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-8 lg:border-l lg:border-border lg:pl-8">
            <section id="records" aria-labelledby="records-title">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="records-title" className="text-xl font-semibold">{copy.dashboardTitle}</h2>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">{copy.dashboardDescription}</p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-teal">
                  <Droplets aria-hidden="true" className="size-5" />
                </span>
              </div>

              <div className="mt-5 space-y-3">
                <div>
                  <label htmlFor="patient-name" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    {copy.patientName}
                  </label>
                  <input
                    id="patient-name"
                    value={patientName}
                    onChange={(event) => setPatientName(event.target.value)}
                    placeholder={copy.namePlaceholder}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {copy.preferredLanguage}: {languageOptions.find((option) => option.value === language)?.native}
                </p>
              </div>

              <section aria-label={copy.accountTitle} className="my-5 border-y border-border py-5">
                <HealthSaathiAuthPanel user={authUser} loading={authLoading} copy={copy} />
              </section>

              <div className="mt-6 grid grid-cols-2 gap-5 border-y border-border py-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{copy.countLabel}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">{recordCount}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">{copy.latestLabel}</p>
                  <p className="mt-1 truncate text-base font-semibold">{latestRecord ? `${latestRecord.value} ${latestRecord.unit}` : "—"}</p>
                </div>
              </div>

              {recordLoadFailed ? (
                <p role="alert" className="py-6 text-sm leading-6 text-destructive">{copy.recordsLoadError}</p>
              ) : recordLoading ? (
                <p role="status" className="py-6 text-sm text-muted-foreground">{copy.loadingRecords}</p>
              ) : records.length === 0 ? (
                <div className="py-7 text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-teal">
                    <Activity aria-hidden="true" className="size-6" />
                  </span>
                  <h3 className="mt-4 font-semibold">{copy.emptyTitle}</h3>
                  <p className="mx-auto mt-1 max-w-xs text-sm leading-5 text-muted-foreground">{copy.emptyDescription}</p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {records.map((record) => (
                    <li key={record.id} className="py-4 first:pt-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{record.value} {record.unit}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{record.context === "fasting" ? copy.fasting : copy.postMeal}</p>
                        </div>
                        <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-teal" />
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarDays aria-hidden="true" className="size-3.5" />
                        <span>{copy.recordedAt}: </span>
                        <time dateTime={record.recordedAt}>{formatRecordTime(record.recordedAt, language)}</time>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <VisitSummaryPanel key={authUser?.id ?? "signed-out"} signedIn={Boolean(authUser)} />

            <section aria-labelledby="safety-title" className="border-t border-border pt-6">
              <h3 id="safety-title" className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck aria-hidden="true" className="size-4 text-teal" />
                {copy.safetyTitle}
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.safetyDescription}</p>
            </section>

            <section aria-labelledby="privacy-title" className="border-t border-border pt-6">
              <h3 id="privacy-title" className="flex items-center gap-2 text-sm font-semibold">
                <Clock3 aria-hidden="true" className="size-4 text-teal" />
                {copy.privacyTitle}
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.privacyDescription}</p>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

function formatRecordTime(value: string, language: HealthLanguage): string {
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
