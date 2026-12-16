import React from 'react';
import IconButton from './IconButton';
import { useTheme } from '../theme/ThemeContext';

export default function ThemeToggleButton() {
  const { theme, toggleMode } = useTheme();

  return <IconButton name={theme.mode === 'light' ? 'moon-outline' : 'sunny-outline'} onPress={toggleMode} />;
}
