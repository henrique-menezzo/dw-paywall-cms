import type { IconDefinition } from '@fortawesome/fontawesome-common-types';
import logoRaw from '../assets/logo.svg?raw';

export function Fa({ icon, size = 16, className }: { icon: IconDefinition; size?: number; className?: string }) {
  const [w, h, , , path] = icon.icon;
  const paths = Array.isArray(path) ? path : [path];
  return (
    <svg className={className} width={size} height={size} viewBox={`0 0 ${w} ${h}`} fill="currentColor" aria-hidden>
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

// The sidebar uses Font Awesome Pro Light; the paths are copied from the CMS
const light = (iconName: string, w: number, d: string) => ({ prefix: 'fal', iconName, icon: [w, 512, [], '', d] }) as unknown as IconDefinition;
export const faStarLight = light('star', 576, 'M383 125.3L309.5-18.9c-4.1-8-12.4-13.1-21.4-13.1s-17.3 5.1-21.4 13.1L193.1 125.3 33.2 150.7c-8.9 1.4-16.3 7.7-19.1 16.3s-.5 18 5.8 24.4l114.4 114.5-25.2 159.9c-1.4 8.9 2.3 17.9 9.6 23.2s16.9 6.1 25 2L288.1 417.6 432.4 491c8 4.1 17.7 3.3 25-2s11-14.2 9.6-23.2L441.7 305.9 556.1 191.4c6.4-6.4 8.6-15.8 5.8-24.4s-10.1-14.9-19.1-16.3L383 125.3zm-5 31.6l144.4 23-103.3 103.5c-7.2 7.2-10.6 17.5-9 27.6L432.9 455.3 302.6 389c-9.1-4.6-19.9-4.6-29 0L143.2 455.3 166 310.9c1.6-10.1-1.7-20.4-9-27.6l-103.3-103.5 144.4-23c10.1-1.6 18.8-7.9 23.5-17.1L288.1 9.6 354.5 139.8c4.6 9.1 13.4 15.5 23.5 17.1z');
export const faVideoLight = light('video', 576, 'M96 96c-17.7 0-32 14.3-32 32l0 256c0 17.7 14.3 32 32 32l256 0c17.7 0 32-14.3 32-32l0-256c0-17.7-14.3-32-32-32L96 96zM32 128c0-35.3 28.7-64 64-64l256 0c35.3 0 64 28.7 64 64l0 256c0 35.3-28.7 64-64 64L96 448c-35.3 0-64-28.7-64-64l0-256zm432 84l0-40 73.6-55.2c4.2-3.1 9.2-4.8 14.4-4.8 13.3 0 24 10.7 24 24l0 240c0 13.3-10.7 24-24 24-5.2 0-10.2-1.7-14.4-4.8l-73.6-55.2 0-40 80 60 0-208-80 60z');
export const faRotateLight = light('arrows-rotate', 512, 'M32.5 241.1C36 188.8 57.7 137.6 97.6 97.6 141.3 53.9 198.6 32 256 32 318 32 377.2 57.5 419.8 102.6L458.9 144 352 144c-8.8 0-16 7.2-16 16s7.2 16 16 16l144 0c8.8 0 16-7.2 16-16l0-144c0-8.8-7.2-16-16-16s-16 7.2-16 16l0 103.8-37-39.1C394.4 29.2 326.8 0 256 0 190.5 0 125 25 75 75 29.3 120.6 4.5 179.2 .6 238.9 0 247.8 6.7 255.4 15.5 256s16.4-6.1 17-14.9zm447 29.9c-3.5 52.3-25.2 103.5-65.1 143.4-43.7 43.7-101 65.6-158.4 65.6-62 0-121.2-25.5-163.8-70.6L53.1 368 160 368c8.8 0 16-7.2 16-16s-7.2-16-16-16L16 336c-8.8 0-16 7.2-16 16L0 496c0 8.8 7.2 16 16 16s16-7.2 16-16l0-103.8 37 39.1c48.6 51.5 116.3 80.6 187 80.6 65.5 0 131-25 181-75 45.6-45.6 70.4-104.3 74.4-164 .6-8.8-6.1-16.4-14.9-17s-16.4 6.1-17 14.9z');
export const faToolsLight = light('screwdriver-wrench', 576, 'M25.4 38.7c-5.4 5.4-6.2 13.8-2 20.2l79.2 118.8c5.9 8.9 15.9 14.2 26.6 14.2l72.2 0 76.3 76.3c-24.6 35.3-21.2 84.2 10.3 115.7L414.2 510.1c18.7 18.7 49.1 18.7 67.9 0l60.1-60.1c18.7-18.7 18.7-49.1 0-67.9L416.1 256c-31.5-31.5-80.4-34.9-115.7-10.3l-76.3-76.3 0-72.2c0-10.7-5.3-20.7-14.2-26.6L91-8.7c-6.3-4.2-14.8-3.4-20.2 2L25.4 38.7zM192.1 160l-62.9 0-71.9-107.9 26.9-26.9 107.9 71.9 0 62.9zM519.5 427.3l-60.1 60.1c-6.2 6.2-16.4 6.2-22.6 0L310.7 361.4c-22.8-22.9-22.8-59.9 0-82.7s59.9-22.8 82.7 0L519.5 404.7c6.2 6.2 6.2 16.4 0 22.6zM45.2 397.1c-28.1 28.1-28.1 73.7 0 101.8s73.7 28.1 101.8 0L242 404c-6.8-8.9-12.4-18.5-16.8-28.5L124.4 476.3c-15.6 15.6-40.9 15.6-56.6 0s-15.6-40.9 0-56.6L214.6 273 192 250.3 45.2 397.1zM256.7 49.9c7 9.5 11.8 20.5 14 32.2 24.9-30.6 62.9-50.1 105.4-50.1 14.9 0 29.2 2.4 42.6 6.8l-61.9 61.9c-3 3-4.7 7.1-4.7 11.3l0 64c0 1.9 .3 3.8 1 5.5 17.7 .1 35.4 3.6 52.1 10.5l27 0c4.2 0 8.3-1.7 11.3-4.7l61.9-61.9c4.4 13.4 6.8 27.7 6.8 42.6 0 32.5-11.4 62.3-30.4 85.7l22.7 22.7c24.8-29.3 39.7-67.1 39.7-108.4 0-28.2-6.9-54.7-19.2-78.1-2.4-4.5-6.7-7.6-11.8-8.4s-10.1 .9-13.7 4.5l-73.9 73.9-41.4 0 0-41.4 73.9-73.9c3.6-3.6 5.3-8.7 4.5-13.7s-3.9-9.4-8.4-11.8C430.8 6.9 404.3 0 376.1 0 329.4 0 287.1 19.1 256.7 49.9z');

// New icon for the cancellation flow: the member heads out the door and the arrow turns back in.
// Drawn on Font Awesome's 512 grid with a stroke close to FA Solid's weight.
export function CancelFlowIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" fill="none" stroke="currentColor" strokeWidth={60} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M184 66H118a54 54 0 0 0-54 54v272a54 54 0 0 0 54 54h66" />
      <path d="M212 176h132a80 80 0 0 1 0 160H226" />
      <path d="M292 272l-66 64 66 64" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  const svg = logoRaw.replace(/fill="#FAFAFA"/gi, 'fill="currentColor"').replace(/width="160" height="15"/, 'width="100%" height="100%"');
  return <span className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}
