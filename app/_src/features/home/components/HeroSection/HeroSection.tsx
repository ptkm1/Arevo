import { ImageBackground, Text, View, Pressable, useWindowDimensions, Animated } from 'react-native';
import { Calendar, MapPin, Trophy, Users } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { heroSectionStyles } from './HeroSectionStyle';
import { assets } from '@/utils/assets';
import { useTheme } from '@/ui/ThemeProvider';

const heroImage = assets.images.heroFutevolei;

export function HeroSection(): JSX.Element {
  const router = useRouter();
  const { tokens } = useTheme();
  const { width } = useWindowDimensions();
  const isNarrow = width < 420;
  const fadeIn = new Animated.Value(0);
  const translateY = new Animated.Value(12);

  const styles = heroSectionStyles

  Animated.parallel([
    Animated.timing(fadeIn, { toValue: 1, duration: 350, useNativeDriver: true }),
    Animated.spring(translateY, { toValue: 0, useNativeDriver: true }),
  ]).start();

  const handleNavigateTournaments = () => {
    router.push('/(tabs)/campeonatos');
  };

  const handleNavigateArenas = () => {
    router.push('/(tabs)/arenas');
  };

  return (
    <ImageBackground source={heroImage} style={styles.background} resizeMode="cover">
      <LinearGradient colors={['rgba(37,99,235,0.65)', 'rgba(37,99,235,0.35)']} style={styles.overlay} />
      <View style={styles.content}>
        <Text style={styles.title}>Arevo</Text>
        <Text style={styles.subtitle}>A plataforma para futevôlei mais completa do mundo</Text>

        <View style={styles.actions}>
          <Pressable style={[styles.actionButton, styles.primaryButton]} onPress={handleNavigateTournaments}>
            <Trophy color={tokens.colors.primary} size={18} />
            <Text style={[styles.actionText, { color: tokens.colors.primary }]}>Ver Campeonatos</Text>
          </Pressable>
          <Pressable style={[styles.actionButton, styles.outlineButton]} onPress={handleNavigateArenas}>
            <Users color={tokens.colors.bg} size={18} />
            <Text style={[styles.actionText, { color: tokens.colors.bg }]}>Buscar por Arenas</Text>
          </Pressable>
        </View>

        <Animated.View style={[styles.highlights, isNarrow ? { flexDirection: 'column' } : { flexDirection: 'row' }, { justifyContent: 'space-between', alignItems: 'stretch', opacity: fadeIn, transform: [{ translateY }] } ]}>
          <View style={[styles.highlightCard, isNarrow ? { width: '100%' } : { flex: 1 }, tokens.shadows.soft]}>
            <Calendar color={tokens.colors.warning} size={28} />
            <Text style={styles.highlightTitle}>Organize Campeonatos</Text>
            <Text style={styles.highlightDescription}>Chaveamento automático com dupla eliminação</Text>
          </View>
          <View style={[styles.highlightCard, isNarrow ? { width: '100%' } : { flex: 1 }, tokens.shadows.soft]}>
            <MapPin color={tokens.colors.success} size={28} />
            <Text style={styles.highlightTitle}>Encontre Arenas</Text>
            <Text style={styles.highlightDescription}>Localize quadras em Salvador e região</Text>
          </View>
          <View style={[styles.highlightCard, isNarrow ? { width: '100%' } : { flex: 1 }, tokens.shadows.soft]}>
            <Users color={tokens.colors.info} size={28} />
            <Text style={styles.highlightTitle}>Conecte-se</Text>
            <Text style={styles.highlightDescription}>Forme duplas e marque jogos</Text>
          </View>
        </Animated.View>
      </View>
    </ImageBackground>
  );
}

export default HeroSection;




