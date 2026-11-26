/** Name of the bundled Lora face for a weight and style. */
export function loraFamily(weight: 400 | 500 | 600, italic: boolean): string {
  if (italic) {
    if (weight !== 400) throw new Error(`No italic Lora face is bundled for weight ${weight}`);
    return 'Lora_400Regular_Italic';
  }
  return { 400: 'Lora_400Regular', 500: 'Lora_500Medium', 600: 'Lora_600SemiBold' }[weight];
}
