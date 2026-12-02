import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { LONG_TEXT_MAX_LENGTH } from '@/domain/habitForm';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const INPUT_MIN_WIDTH = 120;

/**
 * The part the person types. A stored sentence that starts with the prefix (any case) shows only
 * the rest; any other stored value is shown whole, so nothing older is lost.
 */
export function typedPart(value: string, prefix: string): string {
  const rest = value.slice(prefix.length);
  // "I am someone whose…" is not the prefix: the word must end where the prefix does.
  const starts =
    value.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase() && /^(\s|$)/.test(rest);
  return starts ? rest.trimStart() : value;
}

/**
 * The stored sentence: the prefix and what was typed, or '' when nothing was typed. A typed or
 * pasted prefix is not repeated.
 */
export function identitySentence(typed: string, prefix: string): string {
  const rest = typedPart(typed.trim(), prefix).trim();
  return rest ? `${prefix} ${rest}` : '';
}

/**
 * "I am someone who …": the start is fixed inside the input frame and the person types the rest.
 * The value stays untouched until the person edits it.
 */
export function IdentityField(p: { value: string; onChange(v: string): void; error?: string }) {
  const { t } = useTranslation();
  const { colors, radius, size, space, typography } = useTheme();
  const prefix = t('form.identityPrefix');
  const [typed, setTyped] = useState(() => typedPart(p.value, prefix));
  return (
    <View style={{ gap: space.xs }}>
      <View
        style={{
          flexDirection: 'row',
          // At large font sizes the typed part drops below the fixed start instead of squeezing.
          flexWrap: 'wrap',
          alignItems: 'center',
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.sm,
          minHeight: size.touchMin,
          paddingLeft: space.md,
        }}
      >
        {/* Part of the input's spoken label, so TalkBack reads it once. */}
        <Text color="inkMuted" importantForAccessibility="no" accessible={false}>
          {prefix}
        </Text>
        <TextInput
          accessibilityLabel={`${t('form.identity')}, ${prefix}`}
          allowFontScaling
          placeholder={t('form.identityPlaceholder')}
          placeholderTextColor={colors.inkMuted}
          maxLength={LONG_TEXT_MAX_LENGTH + 10}
          value={typed}
          onChangeText={(text) => {
            setTyped(text);
            p.onChange(identitySentence(text, prefix));
          }}
          style={[
            typography.body,
            {
              flex: 1,
              minWidth: INPUT_MIN_WIDTH,
              color: colors.ink,
              minHeight: size.touchMin,
              paddingLeft: space.xs,
              paddingRight: space.md,
            },
          ]}
        />
      </View>
      {p.error ? (
        <Text variant="caption" color="error" accessibilityLiveRegion="polite">
          {p.error}
        </Text>
      ) : null}
    </View>
  );
}
