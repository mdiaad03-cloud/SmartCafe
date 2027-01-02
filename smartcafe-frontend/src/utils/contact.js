export const isPhone = (value) => /^\+?\d{10,15}$/.test(value.replace(/[\s()-]/g, ""));

export const isEmail = (value) => /^\S+@\S+\.\S+$/.test(value.trim());
