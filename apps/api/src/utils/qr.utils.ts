import crypto from 'crypto';

// Dynamically or safely import qrcode to avoid type compilation issues if types aren't explicitly installed
// eslint-disable-next-line @typescript-eslint/no-var-requires
const QRCode = require('qrcode');

export interface GeneratedTokenInfo {
  token: string;
  tokenHash: string;
  tokenPreview: string;
}

/**
 * Generates a cryptographically secure random token and its SHA-256 hash.
 */
export const generateSecureToken = (byteLength: number = 32): GeneratedTokenInfo => {
  const token = crypto.randomBytes(byteLength).toString('hex');
  const tokenHash = hashToken(token);
  const tokenPreview = `${token.slice(0, 6)}...${token.slice(-4)}`;
  return { token, tokenHash, tokenPreview };
};

/**
 * Computes SHA-256 hash of a token.
 */
export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
};

/**
 * Generates a Base64 Data URL for a QR Code image.
 */
export const generateQRDataURL = async (text: string): Promise<string> => {
  try {
    return await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 2,
      scale: 8,
      color: {
        dark: '#124F52', // Deep teal matching StudyNest Arctic Lagoon theme
        light: '#ffffff'
      }
    });
  } catch (err) {
    console.error('Failed to generate QR Data URL:', err);
    throw new Error('QR Code generation failed');
  }
};

/**
 * Generates an SVG string representation of a QR Code.
 */
export const generateQRSVG = async (text: string): Promise<string> => {
  try {
    return await QRCode.toString(text, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: {
        dark: '#1e1b4b',
        light: '#ffffff'
      }
    });
  } catch (err) {
    console.error('Failed to generate QR SVG:', err);
    throw new Error('QR SVG generation failed');
  }
};
