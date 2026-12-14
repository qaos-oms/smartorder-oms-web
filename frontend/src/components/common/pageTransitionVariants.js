export const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.10, 
      delayChildren: 0.25,
    },
  },
};

// Untuk semua halaman biasa: mulai pelan, turun satu per satu
export const item = {
  hidden: { opacity: 0, y: -12 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.8,
      ease: "easeInOut", // Awal gerakan pelan, tidak nyentak
    },
  },
};

// Khusus Dashboard (scroll reveal): muncul kalem & bertahap
export const scrollReveal = {
  hidden: { opacity: 0, y: -16 },
  visible: (customDelay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 1.05,
      delay: customDelay,
      ease: "easeInOut",
    },
  }),
};