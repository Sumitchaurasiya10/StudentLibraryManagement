declare module 'qrcode' {
  interface QRCodeToDataURLOptions {
    type?: string;
    width?: number;
    margin?: number;
    scale?: number;
    color?: {
      dark?: string;
      light?: string;
    };
  }

  export function toDataURL(
    text: string | Buffer,
    options?: QRCodeToDataURLOptions
  ): Promise<string>;

  export function toDataURL(
    text: string | Buffer,
    options: QRCodeToDataURLOptions,
    callback: (err: any, url: string) => void
  ): void;

  export function toDataURL(
    text: string | Buffer,
    callback: (err: any, url: string) => void
  ): void;
}
