// A time field that opens the system time picker (Android clock dialog). On the web build it is a plain time input.
import { createElement } from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { C, FONT } from '../core/theme.js';

const pad = n => String(n).padStart(2, '0');
export const parseHM = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(v || ''); return m ? { hour: +m[1], minute: +m[2] } : null; };

// value: 'HH:MM' or ''. onChange('HH:MM'). onClear (optional): long press empties the field.
export default function TimeButton({ value, onChange, onClear, label, style, textStyle, placeholder = '--:--' }) {
  const hm = parseHM(value);
  if (Platform.OS === 'web') {
    return createElement('input', { type: 'time', value: hm ? `${pad(hm.hour)}:${pad(hm.minute)}` : '', 'aria-label': label, placeholder,
      onChange: e => e.target.value && onChange(e.target.value),
      style: { height: 40, border: `1px solid ${C.rule}`, borderRadius: 10, background: C.wash, color: C.ink, fontFamily: FONT.body, fontSize: 15, textAlign: 'center', ...(style || {}) } });
  }
  const open = () => {
    const d = new Date(); if (hm) d.setHours(hm.hour, hm.minute, 0, 0);
    DateTimePickerAndroid.open({ value: d, mode: 'time', is24Hour: true, onChange: (ev, date) => { if (ev.type === 'set' && date) onChange(`${pad(date.getHours())}:${pad(date.getMinutes())}`); } });
  };
  return (
    <Pressable onPress={open} onLongPress={onClear} accessibilityLabel={label}
      style={[{ height: 40, borderWidth: 1, borderColor: C.rule, borderRadius: 10, backgroundColor: C.wash, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text style={[{ color: hm ? C.ink : 'rgba(176,184,200,0.5)', fontFamily: FONT.body, fontSize: 15, writingDirection: 'ltr' }, textStyle]}>{hm ? `${pad(hm.hour)}:${pad(hm.minute)}` : placeholder}</Text>
    </Pressable>
  );
}
