function readEmail(value: string | undefined) {
  const email = value?.trim();
  if (!email || !/^[a-z\d_+.-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(email)) return null;
  const domain = email.split('@')[1];
  if (/(?:^|\.)example\.(?:com|net|org)$|\.(?:example|invalid|localhost|test)$/i.test(domain)) return null;
  return email;
}

function readInternationalNumber(value: string | undefined) {
  const phone = value?.replace(/[\s()-]/g, '');
  return phone && /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

export function readSupportChannels() {
  return {
    email: readEmail(process.env.SUPPORT_EMAIL),
    phone: readInternationalNumber(process.env.SUPPORT_PHONE),
    whatsapp: readInternationalNumber(process.env.SUPPORT_WHATSAPP),
  };
}
