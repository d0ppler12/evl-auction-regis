"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Phone,
  Building2,
  Shirt,
  Hash,
  UploadCloud,
  CheckCircle2,
  ChevronRight,
  Image as ImageIcon,
  Mail,
  Lock,
  Award,
  Users,
  ArrowLeft,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { invalidateCached, SESSION_URL } from "@/lib/client-cache";
import { normalizePhone } from "@/lib/phone";
import { ReturningPlayerPortal } from "@/components/register/returning-player-portal";
import {
  JERSEY_SIZE_OPTIONS,
  JerseySizeChart,
} from "@/components/register/jersey-size-chart";

type RegisterFlow = "email_gate" | "returning_player" | "new_signup";

export default function RegisterPage() {
  const [flow, setFlow] = useState<RegisterFlow>("email_gate");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [returningPlayer, setReturningPlayer] = useState<any>(null);

  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");
  const [seasonLabel, setSeasonLabel] = useState("EVL 4.0");
  const [registrationOpen, setRegistrationOpen] = useState(true);

  useEffect(() => {
    const emailParam = new URLSearchParams(window.location.search).get("email");
    if (emailParam) {
      const cleaned = emailParam.trim();
      setLoginEmail((prev) => prev || cleaned);
      setFormData((prev) => (prev.email ? prev : { ...prev, email: cleaned }));
    }
    fetch("/api/public/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.current_season_label) setSeasonLabel(d.current_season_label);
        if (typeof d?.registration_open === "boolean") setRegistrationOpen(d.registration_open);
      })
      .catch(() => {});
  }, []);
  const [formData, setFormData] = useState({
    fullName: "",
    age: "",
    phoneNumber: "",
    wing: "",
    flatNumber: "",
    jerseyName: "",
    jerseySize: "",
    jerseyNumber: "",
    experience: "",
    photo: "",
    email: "",
    password: "",
    gender: "",
  });

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const cleaned = loginEmail.trim().toLowerCase();
    if (!cleaned) {
      setLoginError("Please enter your email address.");
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch("/api/players/email-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Unable to verify email.");
        return;
      }

      if (data.seasonLabel) setSeasonLabel(data.seasonLabel);
      if (typeof data.registrationOpen === "boolean") {
        setRegistrationOpen(data.registrationOpen);
      }

      if (data.exists && data.player) {
        invalidateCached(SESSION_URL);
        setReturningPlayer(data.player);
        setFlow("returning_player");
      } else {
        setFormData((prev) => ({ ...prev, email: data.email || cleaned }));
        setStep(1);
        setFlow("new_signup");
      }
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  const resetToEmailGate = () => {
    setFlow("email_gate");
    setReturningPlayer(null);
    setLoginError("");
    setStep(1);
  };

  const handleInputChange = (e: any) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("Image file is too large. Please select a photo under 10MB");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onerror = () =>
        alert("This photo could not be opened. Please choose a JPG or PNG image.");
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.8);
          setPhotoPreview(compressedBase64);
          setFormData((prev) => ({ ...prev, photo: compressedBase64 }));
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = () => {
    if (
      !formData.fullName ||
      !formData.age ||
      !formData.phoneNumber ||
      !formData.wing ||
      !formData.flatNumber ||
      !formData.photo ||
      !formData.email ||
      !formData.password ||
      !formData.gender ||
      !formData.experience
    ) {
      alert(
        "Please fill all required fields in Step 1, select a gender, an experience level, and upload your profile photo."
      );
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      alert("Please enter a valid email address.");
      return false;
    }

    if (formData.password.length < 6) {
      alert("Password must be at least 6 characters long.");
      return false;
    }

    const phoneDigits = normalizePhone(formData.phoneNumber);
    if (phoneDigits.length !== 10) {
      alert("Please enter a valid 10-digit mobile number.");
      return false;
    }

    const ageNum = parseInt(formData.age);
    if (isNaN(ageNum) || ageNum < 10 || ageNum > 90) {
      alert("Please enter a valid age between 10 and 90.");
      return false;
    }

    return true;
  };

  const handleNextStep = (e: React.MouseEvent) => {
    e.preventDefault();
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (!formData.jerseyName || !formData.jerseySize || !formData.jerseyNumber) {
      alert("Please fill all jersey details in Step 2.");
      return;
    }

    const jerseyNum = parseInt(formData.jerseyNumber);
    if (isNaN(jerseyNum) || jerseyNum < 0 || jerseyNum > 999) {
      alert("Please enter a valid jersey number between 0 and 999.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: formData.fullName,
          age: formData.age,
          phone_number: formData.phoneNumber,
          wing_building: `${formData.wing}-${formData.flatNumber}`,
          jersey_name: formData.jerseyName,
          jersey_size: formData.jerseySize,
          jersey_number: formData.jerseyNumber,
          utr_number: "CASH",
          volleyball_experience: formData.experience,
          photo: formData.photo,
          email: formData.email,
          password: formData.password,
          gender: formData.gender,
        }),
      });
      const data = await res.json();
      setIsSubmitting(false);
      if (res.ok) setStep(3);
      else alert(data.error || "Error submitting registration");
    } catch {
      setIsSubmitting(false);
      alert("Error submitting registration");
    }
  };

  const inputClass =
    "w-full bg-amber-50/40 border border-slate-200 rounded-xl py-3.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:bg-white transition-all";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFBF5] text-slate-900 overflow-hidden selection:bg-amber-300">
      {/* Left Visual Section */}
      <div className="w-full lg:w-1/2 relative min-h-[340px] lg:min-h-screen flex flex-col justify-center p-8 lg:p-16 overflow-hidden bg-gradient-to-br from-amber-300 via-orange-400 to-red-600">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 80% 20%, rgba(255, 251, 245, 0.55), transparent 55%)",
          }}
        />

        {/* Content */}
        <div className="relative z-20 flex flex-col h-full justify-center max-w-xl mt-6 lg:mt-0">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-white/95 rounded-2xl p-1.5 flex items-center justify-center shadow-md">
                <img
                  src="/evl-logo.png"
                  alt="EVL Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="px-3.5 py-1 rounded-full bg-white/95 text-orange-700 font-black tracking-widest uppercase text-xs shadow-sm">
                {seasonLabel} · Arena Draft
              </span>
            </div>

            <h1 className="text-5xl lg:text-7xl font-black text-slate-950 leading-[1.05] tracking-tighter mb-6 italic">
              YOUR GAME
              <br />
              <span className="text-white drop-shadow-sm">BEGINS HERE.</span>
            </h1>

            <p className="text-lg lg:text-xl text-slate-950/85 font-semibold mb-12 max-w-md">
              From the court to the EVL spotlight — register now and enter the
              auction pool.
            </p>

            <div className="border-t border-slate-950/15 pt-8">
              <div className="inline-block bg-white/90 backdrop-blur-sm rounded-2xl px-6 py-4 shadow-sm">
                <div className="text-3xl font-black text-slate-900 mb-0.5">₹700</div>
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">
                  Player Entry Fee
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right Form Section */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 lg:p-12 z-20 overflow-y-auto min-h-screen bg-[#FFFBF5]">
        <div className="w-full max-w-xl">
          <div className="bg-white border border-amber-200/80 rounded-3xl p-6 lg:p-10 shadow-[0_20px_50px_-15px_rgba(234,88,12,0.16)] relative overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 absolute top-0 left-0" />

            {!registrationOpen ? (
              <div className="py-12 text-center space-y-5 relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
                  <Lock className="w-8 h-8" />
                </div>
                <div className="space-y-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-widest">
                    {seasonLabel}
                  </span>
                  <h2 className="text-3xl font-black text-slate-900 tracking-tight uppercase">
                    Registrations Closed
                  </h2>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Player entries for {seasonLabel} are currently closed. Check the player pool or match schedule while we prepare for the live auction!
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Link
                    href="/players"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black uppercase tracking-wider shadow-md"
                  >
                    View Player Pool
                  </Link>
                  <Link
                    href="/fixtures"
                    className="px-5 py-2.5 rounded-xl bg-white border border-amber-200 hover:border-orange-400 text-slate-800 text-xs font-black uppercase tracking-wider"
                  >
                    View Fixtures
                  </Link>
                </div>
              </div>
            ) : flow === "email_gate" ? (
              <motion.form
                key="email-gate"
                onSubmit={handleEmailLogin}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative z-10 space-y-6 py-4"
              >
                <div className="border-b border-slate-100 pb-5">
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-widest mb-2">
                    {seasonLabel} Registration
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-1">
                    Player Login
                  </h3>
                  <p className="text-sm text-slate-600">
                    Enter your email and click Login. Returning players confirm{" "}
                    {seasonLabel} directly; new emails automatically open the signup form.
                  </p>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700"
                  >
                    {loginError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="register-email-login"
                    className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2"
                  >
                    Email Address <span className="text-rose-500 ml-0.5">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Mail className="w-5 h-5 text-slate-400" />
                    </div>
                    <input
                      id="register-email-login"
                      type="email"
                      required
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="player@example.com"
                      className={`${inputClass} pl-12 pr-4`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 disabled:opacity-60 text-slate-950 font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.01] active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Checking Email...
                    </>
                  ) : (
                    <>
                      Login <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>

                <div className="pt-3 border-t border-slate-100 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500">
                    Playing in EVL for the first time?
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const cleaned = loginEmail.trim().toLowerCase();
                      if (cleaned) {
                        setFormData((prev) => ({ ...prev, email: cleaned }));
                      }
                      setLoginError("");
                      setStep(1);
                      setFlow("new_signup");
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black uppercase tracking-widest py-3.5 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-xs"
                  >
                    New Player? Register Now <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.form>
            ) : flow === "returning_player" && returningPlayer ? (
              <ReturningPlayerPortal
                initialPlayer={returningPlayer}
                seasonLabel={seasonLabel}
                inputClass={inputClass}
                onResetToLogin={resetToEmailGate}
              />
            ) : (
            <AnimatePresence mode="wait">
              {/* STEP 1 */}
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="relative z-10 space-y-6"
                >
                  <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-6 border-b border-slate-100 pb-6">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-widest mb-1.5">
                        New Player Signup
                      </span>
                      <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-1">
                        Player Registration
                      </h3>
                      <p className="text-sm text-slate-600">
                        Complete the registration form below to join {seasonLabel}.
                      </p>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={resetToEmailGate}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-all"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Login
                      </button>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="flex items-center gap-2 mb-6">
                    <div className="h-1.5 flex-1 rounded-full bg-orange-500 transition-all duration-300" />
                    <div className="h-1.5 flex-1 rounded-full bg-slate-200 transition-all duration-300" />
                    <span className="text-xs font-bold text-slate-500 whitespace-nowrap ml-2">
                      STEP 1 OF 2
                    </span>
                  </div>

                  {/* Form Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Full Name <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <User className="w-5 h-5 text-slate-400" />
                        </div>
                        <input
                          required
                          name="fullName"
                          value={formData.fullName}
                          onChange={handleInputChange}
                          type="text"
                          placeholder="Enter your full name"
                          className={`${inputClass} pl-12 pr-4`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Email Address <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Mail className="w-5 h-5 text-slate-400" />
                        </div>
                        <input
                          required
                          name="email"
                          value={formData.email}
                          onChange={handleInputChange}
                          type="email"
                          placeholder="you@domain.com"
                          className={`${inputClass} pl-12 pr-4`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Password <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Lock className="w-5 h-5 text-slate-400" />
                        </div>
                        <input
                          required
                          name="password"
                          value={formData.password}
                          onChange={handleInputChange}
                          type="password"
                          placeholder="Min 6 characters"
                          className={`${inputClass} pl-12 pr-4`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Gender <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Users className="w-5 h-5 text-slate-400" />
                        </div>
                        <select
                          required
                          name="gender"
                          value={formData.gender}
                          onChange={handleInputChange}
                          className={`${inputClass} pl-12 pr-4 appearance-none cursor-pointer`}
                        >
                          <option value="" disabled>
                            Select Gender
                          </option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Age <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <input
                        required
                        name="age"
                        value={formData.age}
                        onChange={handleInputChange}
                        type="number"
                        placeholder="15 and above"
                        className={`${inputClass} px-4`}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Volleyball Experience <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Award className="w-5 h-5 text-slate-400" />
                        </div>
                        <select
                          required
                          name="experience"
                          value={formData.experience}
                          onChange={handleInputChange}
                          className={`${inputClass} pl-12 pr-4 appearance-none cursor-pointer`}
                        >
                          <option value="" disabled>
                            Select Experience Level
                          </option>
                          <option value="Played prior">Played prior</option>
                          <option value="Playing for the first time">
                            Playing for the first time
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-4 lg:col-span-2">
                      <div className="w-1/2">
                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                          Wing <span className="text-rose-500 ml-0.5">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Building2 className="w-4 h-4 text-slate-400" />
                          </div>
                          <select
                            required
                            name="wing"
                            value={formData.wing}
                            onChange={handleInputChange}
                            className={`${inputClass} pl-9 pr-4 appearance-none cursor-pointer`}
                          >
                            <option value="" disabled>
                              Wing
                            </option>
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                            <option value="D">D</option>
                          </select>
                        </div>
                      </div>
                      <div className="w-1/2">
                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                          Flat No. <span className="text-rose-500 ml-0.5">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Hash className="w-4 h-4 text-slate-400" />
                          </div>
                          <input
                            required
                            name="flatNumber"
                            value={formData.flatNumber}
                            onChange={handleInputChange}
                            type="text"
                            placeholder="101"
                            className={`${inputClass} pl-9 pr-2`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Phone Number <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Phone className="w-5 h-5 text-slate-400" />
                        </div>
                        <input
                          required
                          name="phoneNumber"
                          value={formData.phoneNumber}
                          onChange={handleInputChange}
                          type="tel"
                          placeholder="10-digit mobile number"
                          className={`${inputClass} pl-12 pr-4`}
                        />
                      </div>
                    </div>

                    <div className="lg:col-span-2 pt-2">
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Player Photo <span className="text-rose-500 ml-0.5">*</span>
                      </label>

                      <label
                        htmlFor="photo-upload"
                        className={`flex items-center gap-6 p-4 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${
                          photoPreview
                            ? "border-orange-400 bg-amber-50/70"
                            : "border-slate-300 hover:border-orange-400 bg-amber-50/30"
                        }`}
                      >
                        <div className="relative w-20 h-20 shrink-0">
                          <div
                            className={`absolute inset-0 rounded-full border-2 ${
                              photoPreview ? "border-orange-500" : "border-slate-300"
                            } overflow-hidden shadow-sm flex items-center justify-center bg-white`}
                          >
                            {photoPreview ? (
                              <img
                                src={photoPreview}
                                alt="Preview"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="w-8 h-8 text-slate-400" />
                            )}
                          </div>
                          {photoPreview && (
                            <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center text-white">
                              <CheckCircle2 className="w-4 h-4" />
                            </div>
                          )}
                        </div>

                        <div className="flex-grow">
                          <h4 className="text-sm font-bold text-slate-900 mb-1">
                            {photoPreview ? "Photo Selected & Compressed" : "Upload Photo"}
                          </h4>
                          <p className="text-xs text-slate-600 mb-2">
                            {photoPreview ? "Click to change photo" : "Browse player profile photo"}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-orange-700 bg-amber-100 px-2.5 py-1 rounded">
                            <UploadCloud className="w-3 h-3" /> Auto-Optimized
                          </span>
                        </div>
                      </label>
                      <input
                        type="file"
                        id="photo-upload"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="hidden"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="w-full mt-6 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.01] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    Continue to Jersey Details <ChevronRight className="w-5 h-5" />
                  </button>
                </motion.div>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <motion.form
                  key="step2"
                  onSubmit={handleSubmit}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="relative z-10 space-y-6"
                >
                  <div className="flex justify-between items-end mb-6 border-b border-slate-100 pb-6">
                    <div>
                      <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-1">
                        Jersey Selection
                      </h3>
                      <p className="text-sm text-slate-600">
                        Specify your custom jersey preferences.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mb-6">
                    <div className="h-1.5 flex-1 rounded-full bg-orange-500 transition-all duration-300" />
                    <div className="h-1.5 flex-1 rounded-full bg-orange-500 transition-all duration-300" />
                    <span className="text-xs font-bold text-slate-500 whitespace-nowrap ml-2">
                      STEP 2 OF 2
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Jersey Name <span className="text-rose-500 ml-0.5">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Shirt className="w-5 h-5 text-slate-400" />
                        </div>
                        <input
                          required
                          name="jerseyName"
                          value={formData.jerseyName}
                          onChange={handleInputChange}
                          type="text"
                          placeholder="Name on back"
                          className={`${inputClass} pl-12 pr-4`}
                        />
                      </div>
                    </div>

                    <div className="flex gap-4">
                      <div className="w-1/2">
                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                          Size <span className="text-rose-500 ml-0.5">*</span>
                        </label>
                        <select
                          required
                          name="jerseySize"
                          value={formData.jerseySize}
                          onChange={handleInputChange}
                          className={`${inputClass} px-4 appearance-none cursor-pointer`}
                        >
                          <option value="" disabled>
                            Size
                          </option>
                          {JERSEY_SIZE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-1/2">
                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                          No. <span className="text-rose-500 ml-0.5">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Hash className="w-4 h-4 text-slate-400" />
                          </div>
                          <input
                            required
                            name="jerseyNumber"
                            value={formData.jerseyNumber}
                            onChange={handleInputChange}
                            type="number"
                            placeholder="10"
                            className={`${inputClass} pl-9 pr-2`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <JerseySizeChart />

                  {/* Cash Details Alert */}
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-left relative overflow-hidden mt-6">
                    <div className="flex items-start gap-4">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0 font-black">
                        💵
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 mb-1">
                          CONFIRM YOUR ENTRY
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Complete your ₹700 registration fee in cash through
                          the EVL coordinators below:
                          <br />
                          Nikhil Naik <br />
                          Parth Thakker <br />
                          Tanish Gupta
                        </p>
                        <p className="text-xs text-emerald-700 font-bold mt-2">
                          Player profiles will be approved after payment confirmation.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="w-1/3 bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-800 font-bold py-4 rounded-xl transition-all"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-2/3 px-3 text-sm sm:text-base bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.01] active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? (
                        <span className="animate-pulse">Submitting Profile...</span>
                      ) : (
                        <>
                          Submit Registration <CheckCircle2 className="w-5 h-5 shrink-0" />
                        </>
                      )}
                    </button>
                  </div>
                </motion.form>
              )}

              {/* STEP 3 */}
              {step === 3 && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="relative z-10 text-center py-12 space-y-6"
                >
                  <div className="w-24 h-24 bg-emerald-50 border-2 border-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 className="w-12 h-12 text-emerald-600" />
                  </div>

                  <div>
                    <h3 className="text-3xl font-black text-slate-900 uppercase tracking-tight mb-2">
                      REGISTRATION COMPLETE
                    </h3>
                    <p className="text-slate-600 text-sm max-w-xs mx-auto">
                      Your player profile has been saved successfully. To confirm
                      your eligibility, please pay the ₹700 entry fee in cash to
                      the EVL coordinators.
                    </p>
                  </div>

                  <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 my-8 text-left max-w-sm mx-auto">
                    <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">
                      Player
                    </p>
                    <p className="text-lg font-black text-slate-900">
                      {formData.fullName}
                    </p>
                    <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-3 mb-1">
                      Payment Mode
                    </p>
                    <p className="text-sm font-semibold text-emerald-700">
                      Cash Payment (Pending Verification)
                    </p>
                  </div>

                  <button
                    onClick={() => window.open("/players/login", "_self")}
                    className="w-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.01] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    RETURN TO PLAYER LOGIN
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
