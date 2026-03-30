import { View } from 'react-native';
import { useTheme } from '@/ui/ThemeProvider';
import { ScreenTitle } from '@/components/ScreenTitle';

export function HomeHeader(): JSX.Element {
  const { tokens } = useTheme();

  return (
    <View style={{ backgroundColor: tokens.colors.bg }}>
      <ScreenTitle title="Início" />
    </View>
  );
}

export default HomeHeader;


