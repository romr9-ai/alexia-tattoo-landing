"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  X,
  Send,
} from "lucide-react";
type FormState = {
  client_name: string;
  email: string;
  instagram_handle: string;
  phone_country: "US" | "MX";
  phone_number: string;
  tattoo_concept: string;
  body_zone: string;
  size_category: "small_1000" | "medium_3000" | "large_5000";
  tattoo_style: string;
  availability_note: string;
};

const initialState: FormState = {
  client_name: "",
  email: "",
  instagram_handle: "",
  phone_country: "MX",
  phone_number: "",
  tattoo_concept: "",
  body_zone: "",
  size_category: "small_1000",
  tattoo_style: "",
  availability_note: "",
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

const bodyZoneGroups = [
  {
    label: "Brazo",
    options: [
      "Brazo superior",
      "Brazo superior interno",
      "Antebrazo exterior",
      "Antebrazo interno",
    ],
  },
  {
    label: "Pierna",
    options: [
      "Muslo frontal/ pierna",
      "Muslo atras / pierna",
      "Espinilla / pierna",
      "Pantorrilla / pierna",
      "Toda la pierna",
    ],
  },
  {
    label: "Torso",
    options: ["Cadera", "Pecho", "Costillas", "Abdomen"],
  },
  {
    label: "Espalda",
    options: ["Espalda superior", "Espalda baja", "Toda la espalda"],
  },
  {
    label: "Mano",
    options: ["Manos"],
  },
];

const phoneCountryOptions: { value: FormState["phone_country"]; label: string }[] = [
  { value: "US", label: "USA (+1)" },
  { value: "MX", label: "MEX (+52)" },
];

const phonePlaceholders: Record<FormState["phone_country"], string> = {
  US: "555 123 4567",
  MX: "55 1234 5678",
};

export default function ApplicationForm() {
  const [formData, setFormData] = useState<FormState>(initialState);
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [selectedBodyArea, setSelectedBodyArea] = useState("");
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});

  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_PRESET;
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneDigitsRequired: Record<FormState["phone_country"], number> = {
    US: 10,
    MX: 10,
  };
  const isMotionEnabled = !isSubmitting && !isUploading;
  const inputBaseClass =
    "w-full rounded-2xl border bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/70 outline-none transition focus:ring-2";

  const getInputClass = (hasError?: boolean) =>
    `${inputBaseClass} ${
      hasError
        ? "border-rose-300/60 focus:border-rose-300 focus:ring-rose-300/30"
        : "border-white/30 focus:border-white/70 focus:ring-white/40"
    }`;

  const getFieldError = (
    field: keyof FormState,
    value: string,
    nextCountry?: FormState["phone_country"]
  ) => {
    if (field === "client_name") {
      return value.trim().length > 0 ? "" : "Ingresa tu nombre.";
    }
    if (field === "tattoo_concept") {
      return value.trim().length > 0 ? "" : "Describe tu idea.";
    }
    if (field === "email") {
      if (!value.trim()) {
        return "El correo es obligatorio.";
      }
      return emailPattern.test(value.trim()) ? "" : "Introduce un correo valido.";
    }
    if (field === "phone_number") {
      if (!value.trim()) {
        return "El numero es obligatorio.";
      }
      const digits = value.replace(/\D/g, "");
      const requiredDigits = phoneDigitsRequired[nextCountry ?? formData.phone_country];
      return digits.length === requiredDigits
        ? ""
        : `El numero debe tener ${requiredDigits} digitos.`;
    }
    return "";
  };

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length || !cloudName || !uploadPreset) {
      return;
    }

    setIsUploading(true);
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", uploadPreset);

        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
          {
            method: "POST",
            body: formData,
          }
        );

        if (!response.ok) {
          continue;
        }

        const data = (await response.json()) as { secure_url?: string };
        if (data.secure_url) {
          setReferenceImages((prevImages) => {
            if (prevImages.includes(data.secure_url!)) {
              return prevImages;
            }
            if (prevImages.length >= 6) {
              return prevImages;
            }
            return [...prevImages, data.secure_url!];
          });
        }
      }
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };

  const handleRemoveReference = (url: string) => {
    setReferenceImages((prevImages) => prevImages.filter((image) => image !== url));
  };

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage(null);
    const fieldName = name as keyof FormState;
    setFieldErrors((prev) => {
      const next = { ...prev };
      const error = getFieldError(fieldName, value);
      if (error) {
        next[fieldName] = error;
      } else {
        delete next[fieldName];
      }
      if (fieldName === "phone_country") {
        const phoneError = getFieldError(
          "phone_number",
          formData.phone_number,
          value as FormState["phone_country"]
        );
        if (phoneError) {
          next.phone_number = phoneError;
        } else {
          delete next.phone_number;
        }
      }
      return next;
    });
  };

  const handleSelect = (name: keyof FormState, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage(null);
  };

  const resetForm = () => {
    setFormData(initialState);
    setReferenceImages([]);
    setSelectedBodyArea("");
  };

  const handleReturnHome = () => {
    resetForm();
    setStep(0);
    setSuccessMessage(null);
    setErrorMessage(null);
  };

  const isStepValid = (currentStep: number) => {
    if (currentStep === 1) {
      return (
        !getFieldError("client_name", formData.client_name) &&
        !getFieldError("tattoo_concept", formData.tattoo_concept)
      );
    }
    if (currentStep === 2) {
      return (
        selectedBodyArea.trim().length > 0 &&
        formData.body_zone.trim().length > 0
      );
    }
    if (currentStep === 3) {
      return (
        formData.size_category.trim().length > 0 &&
        formData.tattoo_style.trim().length > 0
      );
    }
    if (currentStep === 4) {
      return formData.availability_note.trim().length > 0;
    }
    if (currentStep === 5) {
      return (
        !getFieldError("email", formData.email) &&
        !getFieldError("phone_number", formData.phone_number)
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
    setStep((prev) => Math.min(prev + 1, 5));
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
    if (step !== 5) {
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
      const response = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          reference_images: referenceImages,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `Error ${response.status} enviando correo: ${errorBody}`
        );
      }

      setSuccessMessage("Tu proyecto ha sido enviado.");
      resetForm();
      setStep(6);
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

  const containerClassName =
    step === 0
      ? "w-full bg-transparent font-sans"
      : "mx-auto h-auto w-full max-w-md bg-transparent p-8 font-sans";

  return (
    <motion.section
      className={containerClassName}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="flex items-center justify-end text-[11px] uppercase tracking-[0.35em] text-white/90">
        {step > 0 && step < 6 && <span>{`Paso ${step} de 5`}</span>}
      </div>
      {step > 0 && step < 6 && (
        <div
          className="mt-3 flex items-center justify-end gap-2"
          role="progressbar"
          aria-label="Progreso del formulario"
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={step}
        >
          {Array.from({ length: 5 }, (_, index) => {
            const isActive = index + 1 <= step;
            return (
              <motion.span
                key={index}
                className={`h-1.5 w-6 rounded-full ${
                  isActive ? "bg-white/80" : "bg-white/20"
                }`}
                initial={false}
                animate={
                  isMotionEnabled
                    ? { opacity: isActive ? 1 : 0.35, scale: isActive ? 1 : 0.92 }
                    : { opacity: isActive ? 1 : 0.35, scale: 1 }
                }
                transition={isMotionEnabled ? { duration: 0.35, ease: "easeOut" } : {}}
              />
            );
          })}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={step === 0 ? "min-h-screen" : "mt-8"}
      >
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="min-h-screen w-full flex flex-col justify-between p-4 md:p-8 text-white relative overflow-hidden bg-transparent"
            >
              <div className="w-full text-center pt-4 z-10" />

              <div className="flex-grow flex flex-col items-center justify-center z-10">
                <div className="mb-8 flex flex-nowrap items-center justify-center gap-x-2 whitespace-nowrap text-[10px] sm:text-xs md:text-sm leading-relaxed tracking-wide text-white/80">
                  <span>Lidia Ipsum</span>
                  <span aria-hidden="true" className="opacity-70">
                    •
                  </span>
                  <span>Artista</span>
                  <span aria-hidden="true" className="opacity-70">
                    •
                  </span>
                  <span>Mágico Botánico</span>
                  <span aria-hidden="true" className="opacity-70">
                    •
                  </span>
                  <span>Mexicali B.C.</span>
                </div>

                <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl leading-none text-center flex flex-col items-center drop-shadow-sm my-4">
                  <span>PIDE</span>
                  <span>UN</span>
                  <span>DESEO</span>
                </h1>

                <motion.button
                  onClick={handleStartMagic}
                  disabled={isAnimatingOut}
                  className="mt-6 relative outline-none cursor-pointer"
                  animate={
                    !isAnimatingOut
                      ? { scale: [1, 1.05, 1] }
                      : { scale: 1 }
                  }
                  transition={
                    !isAnimatingOut
                      ? { duration: 2, ease: "easeInOut", repeat: Infinity }
                      : { duration: 0.25, ease: "easeOut" }
                  }
                  whileHover={!isAnimatingOut ? { scale: 1.1, rotate: 15 } : {}}
                  whileTap={!isAnimatingOut ? { scale: 0.9 } : {}}
                >
                  <motion.div
                    className="relative w-36 h-36 md:w-52 md:h-52 drop-shadow-[0_0_15px_rgba(255,255,255,0.6)]"
                    animate={
                      isAnimatingOut
                        ? { rotate: 720, scale: 0, opacity: 0 }
                        : { rotate: 0, scale: 1, opacity: 1 }
                    }
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                  >
                    <Image
                      src="/logos-07.svg"
                      alt="Pedir Deseo"
                      fill
                      priority
                      sizes="(min-width: 768px) 13rem, 9rem"
                    />
                  </motion.div>
                </motion.button>
                <motion.p
                  className="mt-3 text-xs uppercase tracking-[0.3em] text-white/80"
                  animate={!isAnimatingOut ? { opacity: [0.5, 1, 0.5] } : { opacity: 0 }}
                  transition={{ duration: 3.6, ease: "easeInOut", repeat: Infinity }}
                >
                  Toca la estrella para comenzar
                </motion.p>
              </div>

              <div className="w-full flex flex-col items-center gap-4 text-xs md:text-sm font-serif opacity-90 pb-2 text-center z-10">
                <div className="max-w-md">
                  <p className="leading-relaxed font-sans">
                    Sigue tu propio camino del arte en tu cuerpo, hagamos juntos
                    marcas llenas de simbolismo que hagan de tu piel un lienzo
                    único y especial.
                  </p>
                </div>

              </div>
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
                Gracias por confiarme tu idea. Solo necesito unos datos para
                entenderla bien.
              </p>
              <label className="block space-y-2 text-sm text-white/90">
                Nombre
                <input
                  name="client_name"
                  value={formData.client_name}
                  onChange={handleChange}
                  required
                  className={getInputClass(Boolean(fieldErrors.client_name))}
                  placeholder="Nombre"
                  aria-invalid={Boolean(fieldErrors.client_name)}
                  aria-describedby={
                    fieldErrors.client_name ? "client-name-error" : undefined
                  }
                />
                {fieldErrors.client_name && (
                  <span id="client-name-error" className="text-xs text-rose-200">
                    {fieldErrors.client_name}
                  </span>
                )}
              </label>
              <label className="block space-y-2 text-sm text-white/90">
                Idea principal
                <textarea
                  name="tattoo_concept"
                  value={formData.tattoo_concept}
                  onChange={handleChange}
                  required
                  rows={5}
                  className={`${getInputClass(
                    Boolean(fieldErrors.tattoo_concept)
                  )} resize-none`}
                  placeholder="Me gustaria tatuarme una amapola..."
                  aria-invalid={Boolean(fieldErrors.tattoo_concept)}
                  aria-describedby={
                    fieldErrors.tattoo_concept ? "tattoo-concept-error" : undefined
                  }
                />
                {fieldErrors.tattoo_concept && (
                  <span id="tattoo-concept-error" className="text-xs text-rose-200">
                    {fieldErrors.tattoo_concept}
                  </span>
                )}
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
                  En que zona principal te tatuarias?
                </p>
                {!selectedBodyArea ? (
                  <div className="grid gap-3 md:grid-cols-3">
                    {bodyZoneGroups.map((group) => (
                      <button
                        key={group.label}
                        type="button"
                        onClick={() => {
                          setSelectedBodyArea(group.label);
                          handleSelect("body_zone", "");
                        }}
                        className="rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-left text-xs text-white/90 transition hover:bg-white/20"
                      >
                        {group.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-2xl border border-white/70 bg-white/30 px-4 py-2 text-xs text-white">
                      {selectedBodyArea}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBodyArea("");
                        handleSelect("body_zone", "");
                      }}
                      className="text-xs uppercase tracking-[0.25em] text-white/80 transition hover:text-white"
                    >
                      Cambiar zona
                    </button>
                  </div>
                )}
              </div>
              {selectedBodyArea && (
                <div className="space-y-3">
                  <p className="text-sm text-white/85">
                    {`Selecciona la zona especifica de ${selectedBodyArea}`}
                  </p>
                  <div className="grid gap-3 md:grid-cols-3">
                    {(
                      bodyZoneGroups.find(
                        (group) => group.label === selectedBodyArea
                      )?.options ?? []
                    ).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => handleSelect("body_zone", option)}
                        className={`rounded-2xl border px-4 py-3 text-left text-xs transition ${
                          formData.body_zone === option
                            ? "border-white/70 bg-white/30 text-white"
                          : "border-white/30 bg-white/10 text-white/90 hover:bg-white/20"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
                          : "border-white/30 bg-white/10 text-white/90 hover:bg-white/20"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-white/80">
                  El precio final se confirmara una vez que la artista revise tu idea.
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-sm text-white/85">Que estilo te gustaria?</p>
                <div className="grid gap-3 md:grid-cols-2">
                  {styleOptions.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleSelect("tattoo_style", option)}
                      className={`rounded-2xl border px-4 py-3 text-left text-xs transition ${
                        formData.tattoo_style === option
                          ? "border-white/70 bg-white/30 text-white"
                          : "border-white/30 bg-white/10 text-white/90 hover:bg-white/20"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/30 bg-white/10 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-white">
                  <ImagePlus className="h-4 w-4" />
                  Adjunta imagenes de referencia
                </div>
                <p className="mt-2 text-xs text-white/85">
                  Inspiran el estilo y la composicion.
                </p>

                <div className="mt-3 space-y-2">
                  {referenceImages.length >= 6 ? (
                    <span className="text-xs text-white/85">
                      Máximo de 6 imágenes alcanzado
                    </span>
                  ) : (
                    <>
                      <input
                        id="file-upload"
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                      <label
                        htmlFor="file-upload"
                        className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#6476FF] shadow-sm transition hover:-translate-y-0.5 cursor-pointer"
                      >
                        <ImagePlus className="h-4 w-4" />
                        Seleccionar Fotos
                      </label>
                    </>
                  )}
                  {isUploading && (
                    <span className="text-xs text-white/85">Subiendo...</span>
                  )}
                </div>

                {referenceImages.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <AnimatePresence mode="popLayout">
                      {referenceImages.map((url) => (
                        <motion.div
                        key={url}
                        className="relative h-20 w-20 overflow-hidden rounded-2xl border border-white/20 bg-white/5"
                        initial={isMotionEnabled ? { opacity: 0, y: 6 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        exit={isMotionEnabled ? { opacity: 0, y: -4 } : undefined}
                        transition={
                          isMotionEnabled ? { duration: 0.25, ease: "easeOut" } : {}
                        }
                        layout
                      >
                        <img
                          src={url}
                          alt="Imagen de referencia"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveReference(url)}
                          className="absolute right-1 top-1 rounded-full bg-black/50 p-1 text-white/80 transition hover:text-white"
                          aria-label="Eliminar imagen"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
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
              <div className="space-y-2">
                <p className="text-sm text-white/85">
                  Para cuando te gustaria tu cita?
                </p>
                <p className="text-xs text-white/80">
                  Coloca varias opciones, de preferencia que sea tu dia de
                  descanso laboral.
                </p>
                <textarea
                  name="availability_note"
                  value={formData.availability_note}
                  onChange={handleChange}
                  required
                  rows={3}
                  className="w-full resize-none rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/70 outline-none transition focus:border-white/70 focus:ring-2 focus:ring-white/40"
                  placeholder="Me gustaria una cita algun sabado de este mes..."
                />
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
              <div className="space-y-3">
                <p className="text-sm text-white/85">
                  Dejame tu numero de celular y correo para contactarte.
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <input
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className={getInputClass(Boolean(fieldErrors.email))}
                      placeholder="correo@ejemplo.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "email-error" : undefined}
                    />
                    {fieldErrors.email && (
                      <p id="email-error" className="text-xs text-rose-200">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <input
                      name="instagram_handle"
                      value={formData.instagram_handle}
                      onChange={handleChange}
                      className={getInputClass(false)}
                      placeholder="Instagram (Opcional)"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[140px,1fr]">
                    <select
                      name="phone_country"
                      value={formData.phone_country}
                      onChange={handleChange}
                      className={getInputClass(false)}
                    >
                      {phoneCountryOptions.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                          className="text-slate-900"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <div className="space-y-2">
                      <input
                        name="phone_number"
                        type="tel"
                        value={formData.phone_number}
                        onChange={handleChange}
                        required
                        inputMode="tel"
                        className={getInputClass(Boolean(fieldErrors.phone_number))}
                        placeholder={phonePlaceholders[formData.phone_country]}
                        aria-invalid={Boolean(fieldErrors.phone_number)}
                        aria-describedby={
                          fieldErrors.phone_number ? "phone-number-error" : undefined
                        }
                      />
                      {fieldErrors.phone_number && (
                        <p id="phone-number-error" className="text-xs text-rose-200">
                          {fieldErrors.phone_number}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 6 && (
            <motion.div
              key="step-6"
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
                <h3 className="font-serif text-2xl">
                  ¡Propuesta enviada con éxito! 🖤
                </h3>
                <p className="mt-3 text-sm">
                  Lidia revisará tu idea con calma y te enviará una cotización
                  personalizada. En un plazo máximo de 1 a 3 dias habiles recibirás un correo con
                  los siguientes pasos.
                </p>
                <p className="mt-4 text-xs text-slate-700">
                  Recuerda revisar tu carpeta de Spam si no ves nuestro correo.
                </p>
                <button
                  type="button"
                  onClick={handleReturnHome}
                  className="mt-6 inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white transition hover:bg-slate-800"
                >
                  Volver al inicio
                </button>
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

      {step > 0 && step < 6 && (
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

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-full bg-white/80 px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#6476FF] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              Siguiente
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <motion.button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#6476FF_0%,#CA76FF_100%)] px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-70 font-serif"
              animate={
                isMotionEnabled && !isSubmitting
                  ? { scale: [1, 1.02, 1] }
                  : { scale: 1 }
              }
              transition={
                isMotionEnabled && !isSubmitting
                  ? { duration: 1.8, ease: "easeInOut", repeat: Infinity }
                  : {}
              }
            >
              <Send className="h-4 w-4" />
              Enviar
            </motion.button>
          )}
        </div>
      )}
    </motion.section>
  );
}
