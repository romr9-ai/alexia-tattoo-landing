"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CldUploadWidget } from "next-cloudinary";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Send,
} from "lucide-react";
import { supabase } from "../lib/supabase";

type FormState = {
  client_name: string;
  email: string;
  instagram_handle: string;
  phone_number: string;
  tattoo_concept: string;
  body_zone: string;
  size_category: "small_1000" | "medium_3000" | "large_5000";
  tattoo_style: string;
  availability_note: string;
  chosen_package: string;
};

const initialState: FormState = {
  client_name: "",
  email: "",
  instagram_handle: "",
  phone_number: "",
  tattoo_concept: "",
  body_zone: "",
  size_category: "small_1000",
  tattoo_style: "",
  availability_note: "",
  chosen_package: "",
};

const stepVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
};

const sizeOptions = [
  { value: "small_1000", label: "Pequeno / 7cm o menos" },
  {
    value: "medium_3000",
    label: "Media sesion / piezas medianas 10cm a 15cm",
  },
  {
    value: "large_5000",
    label: "Sesion completa / disenos fluidos y grandes 20cm o mas",
  },
];

const styleOptions = [
  "Negro con sombras suaves",
  "Negro con detalles de color",
  "Full color",
  "Linea fina",
  "Crayon style",
];

const packageOptions = [
  "Piezas pequenas 7cm o menos $1000+",
  "Media sesion 10cm a 15cm $1500+",
  "Sesion completa 20cm o mas $3000+",
];

export default function ApplicationForm() {
  const [formData, setFormData] = useState<FormState>(initialState);
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_PRESET;
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage(null);
  };

  const handleSelect = (name: keyof FormState, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage(null);
  };

  const resetForm = () => {
    setFormData(initialState);
    setReferenceImages([]);
  };

  const isStepValid = (currentStep: number) => {
    if (currentStep === 1) {
      return (
        formData.client_name.trim().length > 0 &&
        formData.tattoo_concept.trim().length > 0
      );
    }
    if (currentStep === 2) {
      return (
        formData.body_zone.trim().length > 0 &&
        formData.size_category.trim().length > 0 &&
        formData.tattoo_style.trim().length > 0
      );
    }
    if (currentStep === 3) {
      return formData.availability_note.trim().length > 0;
    }
    if (currentStep === 4) {
      return (
        formData.email.trim().length > 0 &&
        formData.phone_number.trim().length > 0 &&
        formData.chosen_package.trim().length > 0
      );
    }
    return true;
  };

  const handleNext = () => {
    if (!isStepValid(step)) {
      setErrorMessage("Completa los campos requeridos para continuar.");
      return;
    }
    setErrorMessage(null);
    setStep((prev) => Math.min(prev + 1, 4));
  };

  const handleBack = () => {
    setErrorMessage(null);
    setStep((prev) => Math.max(prev - 1, 0));
  };

  const handleStartMagic = () => {
    if (isAnimatingOut) {
      return;
    }
    setErrorMessage(null);
    setIsAnimatingOut(true);
    setTimeout(() => {
      setStep(1);
      setIsAnimatingOut(false);
    }, 600);
  };

  const handleSubmit = async (
    event?: React.FormEvent<HTMLFormElement> | React.MouseEvent<HTMLButtonElement>
  ) => {
    if (event) {
      event.preventDefault();
    }
    if (step !== 4) {
      return;
    }
    if (!isStepValid(step)) {
      setErrorMessage("Completa los campos requeridos para enviar.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const { error } = await supabase.from("applications").insert({
        ...formData,
        reference_images: referenceImages,
      });

      if (error) {
        throw error;
      }

      setSuccessMessage("Tu proyecto ha sido enviado.");
      resetForm();
      setStep(5);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No pudimos enviar la solicitud. Intenta nuevamente.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.section
      className="mx-auto h-auto w-full max-w-md rounded-[32px] border border-white/30 bg-white/20 p-8 shadow-[0_30px_90px_rgba(100,118,255,0.2)] backdrop-blur-md"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.35em] text-white/80">
        <span>Mistico Botanico</span>
        {step > 0 && step < 5 && <span>{`Paso ${step} de 4`}</span>}
      </div>

      <form onSubmit={handleSubmit} className="mt-8">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-0"
              variants={stepVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center gap-6 text-center"
            >
              <div>
                <h2 className="font-[var(--font-serif)] text-3xl font-semibold text-white md:text-4xl">
                  PIDE UN DESEO
                </h2>
                <p className="mt-3 text-sm text-white/80">
                  Los suenos se hacen realidad, hagamos un jardin en tu piel.
                </p>
              </div>
              <motion.button
                type="button"
                onClick={handleStartMagic}
                disabled={isAnimatingOut}
                className="flex items-center justify-center rounded-full border border-white/40 bg-white/20 p-6 text-white shadow-[0_0_30px_rgba(231,199,255,0.7)]"
                animate={
                  isAnimatingOut
                    ? {
                        scale: 0.5,
                        opacity: 0,
                        boxShadow: "0 0 0 rgba(231,199,255,0)",
                      }
                    : {
                        scale: [1, 1.05, 1],
                        opacity: 1,
                        boxShadow: [
                          "0 0 20px rgba(231,199,255,0.4)",
                          "0 0 40px rgba(202,118,255,0.7)",
                          "0 0 20px rgba(231,199,255,0.4)",
                        ],
                      }
                }
                transition={
                  isAnimatingOut
                    ? { duration: 0.6, ease: "easeInOut" }
                    : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                }
              >
                <motion.img
                  src="/logos-07.svg"
                  alt="Logo"
                  className="h-24 w-24"
                  animate={
                    isAnimatingOut
                      ? { rotate: 720, scale: [1, 1.5, 0], opacity: [1, 1, 0] }
                      : { rotate: 0, scale: 1, opacity: 1 }
                  }
                  transition={{ duration: 0.6, ease: "easeInOut" }}
                />
              </motion.button>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-1"
              variants={stepVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <p className="text-sm text-white/85">
                Gracias por interesarte en mi propuesta de tatuaje Magico
                Botanico: un estilo especializado en piezas organicas con
                sombras suaves y fluidas que se adaptan a tu cuerpo. Para darte
                la mejor atencion cuentame lo siguiente:
              </p>
              <label className="block space-y-2 text-sm text-white/80">
                Nombre
                <input
                  name="client_name"
                  value={formData.client_name}
                  onChange={handleChange}
                  required
                  className="w-full rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/60 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                  placeholder="Nombre"
                />
              </label>
              <label className="block space-y-2 text-sm text-white/80">
                Idea principal
                <textarea
                  name="tattoo_concept"
                  value={formData.tattoo_concept}
                  onChange={handleChange}
                  required
                  rows={5}
                  className="w-full resize-none rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/60 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                  placeholder="Me gustaria tatuarme una amapola..."
                />
              </label>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              variants={stepVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <div className="space-y-3">
                <p className="text-sm text-white/85">
                  En que zona te tatuarias?
                </p>
                <input
                  name="body_zone"
                  value={formData.body_zone}
                  onChange={handleChange}
                  required
                  className="w-full rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/60 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                  placeholder="Pecho, Antebrazo..."
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm text-white/85">
                  De que tamano seria tu tatuaje?
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  {sizeOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleSelect("size_category", option.value)}
                      className={`rounded-2xl border px-4 py-4 text-left text-xs transition ${
                        formData.size_category === option.value
                          ? "border-white/70 bg-white/30 text-white"
                          : "border-white/30 bg-white/10 text-white/80 hover:bg-white/20"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm text-white/85">
                  Que estilo te gustaria?
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  {styleOptions.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleSelect("tattoo_style", option)}
                      className={`rounded-2xl border px-4 py-3 text-left text-xs transition ${
                        formData.tattoo_style === option
                          ? "border-white/70 bg-white/30 text-white"
                          : "border-white/30 bg-white/10 text-white/80 hover:bg-white/20"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              variants={stepVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <div className="rounded-2xl border border-white/30 bg-white/10 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-white">
                  <ImagePlus className="h-4 w-4" />
                  Adjunta imagenes de referencia
                </div>
                <p className="mt-2 text-xs text-white/70">
                  Inspiran el estilo y la composicion.
                </p>

                <div className="mt-3">
                  <CldUploadWidget
                    uploadPreset={uploadPreset}
                    options={{
                      cloudName,
                      multiple: false,
                      sources: ["local", "camera", "url"],
                    }}
                    onSuccess={(result) => {
                      const info = result.info as { secure_url?: string };
                      if (info?.secure_url) {
                        setReferenceImages((prev) => [...prev, info.secure_url!]);
                      }
                    }}
                  >
                    {({ open }) => (
                      <button
                        type="button"
                        onClick={() => open()}
                        className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#6476FF] shadow-sm transition hover:-translate-y-0.5"
                      >
                        <ImagePlus className="h-4 w-4" />
                        Subir imagen
                      </button>
                    )}
                  </CldUploadWidget>
                </div>

                {referenceImages.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-white/80">
                    {referenceImages.map((url) => (
                      <span
                        key={url}
                        className="rounded-full border border-white/40 bg-white/20 px-3 py-1"
                      >
                        Imagen cargada
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-sm text-white/85">
                  Para cuando te gustaria tu cita?
                </p>
                <p className="text-xs text-white/60">
                  Coloca varias opciones, de preferencia que sea tu dia de
                  descanso laboral.
                </p>
                <textarea
                  name="availability_note"
                  value={formData.availability_note}
                  onChange={handleChange}
                  required
                  rows={3}
                  className="w-full resize-none rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/60 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                  placeholder="Me gustaria una cita algun sabado de este mes..."
                />
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step-4"
              variants={stepVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <div className="space-y-3">
                <p className="text-sm text-white/85">
                  Dejame tu numero de cel y correo para contactarte.
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  <input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/60 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                    placeholder="correo@ejemplo.com"
                  />
                  <input
                    name="phone_number"
                    value={formData.phone_number}
                    onChange={handleChange}
                    required
                    className="w-full rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/60 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                    placeholder="+52 555 555 555"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm text-white/85">
                  He disenado estos paquetes para que el proceso sea mas sencillo
                  Cual se adapta mejor a tu idea?
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  {packageOptions.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleSelect("chosen_package", option)}
                      className={`rounded-2xl border px-4 py-4 text-left text-xs transition ${
                        formData.chosen_package === option
                          ? "border-white/70 bg-white/30 text-white"
                          : "border-white/30 bg-white/10 text-white/80 hover:bg-white/20"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 5 && (
            <motion.div
              key="step-5"
              variants={stepVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 text-white">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-xs uppercase tracking-[0.3em]">
                  Enviado
                </span>
              </div>
              <div className="rounded-3xl bg-[#E7C7FF] p-8 text-center text-slate-900 shadow-md">
                <h3 className="font-[var(--font-serif)] text-2xl">
                  Tu proyecto ha sido enviado!
                </h3>
                <p className="mt-3 text-sm">
                  Recibiras una copia en tu correo electronico. Me pondre en
                  contacto contigo dentro de 1 a 3 dias habiles. Muchas gracias
                  por elegirme como tu artista, nos vemos pronto para cumplir tu
                  deseo.
                </p>
                <p className="mt-4 text-sm font-semibold">-Lidia</p>
                {successMessage && (
                  <p className="mt-4 text-xs uppercase tracking-[0.3em] text-slate-700">
                    {successMessage}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {errorMessage && (
        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-white/40 bg-white/20 px-4 py-3 text-sm text-white">
          <AlertTriangle className="h-4 w-4" />
          {errorMessage}
        </div>
      )}

      {step > 0 && step < 5 && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 0 || isSubmitting}
            className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/20 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white transition hover:bg-white/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ArrowLeft className="h-4 w-4" />
            Atras
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-full bg-white/80 px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#6476FF] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              Siguiente
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#6476FF_0%,#CA76FF_100%)] px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-70"
            >
              <Send className="h-4 w-4" />
              Enviar
            </button>
          )}
        </div>
      )}
    </motion.section>
  );
}
