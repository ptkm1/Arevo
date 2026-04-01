import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { useTheme } from '@/ui/ThemeProvider';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';

export default function HelpScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  const openWhatsApp = () => {
    Linking.openURL('https://wa.me/5571987647780');
  };
  const openEmail = () => {
    Linking.openURL('mailto:contato@arevo.com.br');
  };
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setExpanded((e) => ({ ...e, [key]: !e[key] }));
  const faqs = [
    {
      key: 'criar-conta',
      q: 'Como criar uma conta?',
      a:
        "Para criar uma conta, clique no botão 'Entrar' no topo da página e depois selecione 'Criar conta'. Preencha seus dados e aceite os termos de uso.",
    },
    {
      key: 'inscrever-aula',
      q: 'Como me inscrever em uma aula?',
      a:
        "Acesse a página de detalhes da arena, escolha a aula desejada e clique em 'Agendar aula'. Você pode cancelar até 15min antes do início da aula.",
    },
    {
      key: 'participar-campeonato',
      q: 'Como participar de um campeonato?',
      a:
        "Vá para a página 'Campeonatos', escolha o campeonato desejado, selecione a categoria e faça sua inscrição com um parceiro.",
    },
    {
      key: 'voucher-experimental',
      q: 'Como funciona o voucher experimental?',
      a:
        "Se uma arena disponibiliza voucher experimental, você pode usar o código para fazer uma aula experimental gratuita. Cada usuário pode usar apenas uma vez por arena.",
    },
    {
      key: 'seguir-jogadores',
      q: 'Como seguir outros jogadores?',
      a:
        "Na página 'Pesquisar', você pode buscar jogadores e clicar no botão 'Seguir' para acompanhar suas atividades no feed.",
    },
    {
      key: 'criar-publicacao',
      q: 'Como criar uma publicação?',
      a:
        "Na página 'Feed', clique no botão de criar post, escreva seu conteúdo, adicione fotos ou arquivos se desejar, e clique em 'Postar'.",
    },
    {
      key: 'enviar-mensagens',
      q: 'Como enviar mensagens?',
      a:
        "Acesse a página 'Mensagens', selecione um contato ou inicie uma nova conversa buscando pelo nome do usuário.",
    },
    {
      key: 'cadastrar-arena',
      q: 'Como cadastrar a minha arena?',
      a:
        'Para cadastrar sua arena, você precisa entrar em contato conosco no whatsapp e solicitar a tabela de planos.',
    },
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle
        title="Central de Ajuda"
        subtitle="Encontre respostas para suas dúvidas sobre a plataforma"
        align="left"
        onBackPress={onBackPress}
      />
      <ScrollView contentContainerStyle={[styles.container]}>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>WhatsApp</Text>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
          <Text style={[styles.text, { color: tokens.colors.text }]}>Fale conosco pelo WhatsApp</Text>
          <TouchableOpacity style={[styles.action, { borderColor: tokens.colors.primary }]} onPress={openWhatsApp}><Text style={[styles.actionText, { color: tokens.colors.primary }]}>Abrir</Text></TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Email</Text>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
          <Text style={[styles.text, { color: tokens.colors.text }]}>contato@arevo.com.br</Text>
          <TouchableOpacity style={[styles.action, { borderColor: tokens.colors.primary }]} onPress={openEmail}><Text style={[styles.actionText, { color: tokens.colors.primary }]}>Enviar</Text></TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Tutoriais</Text>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }><Text style={[styles.text, { color: tokens.colors.text }]}>Guias e vídeos (EM BREVE)</Text></View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Perguntas Frequentes</Text>
        <View style={[styles.cardList, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }]}>
          {faqs.map((item) => (
            <View key={item.key} style={[styles.faqBox, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}>
              <TouchableOpacity onPress={() => toggle(item.key)} style={styles.faqHeader}>
                <Text style={[styles.faqQuestion, { color: tokens.colors.textStrong }]}>{item.q}</Text>
                <Text style={[styles.faqToggle, { color: tokens.colors.textMuted }]}>{expanded[item.key] ? '−' : '+'}</Text>
              </TouchableOpacity>
              {expanded[item.key] && (
                <View style={[styles.faqAnswerBox, { borderTopColor: tokens.colors.stroke, backgroundColor: tokens.colors.bgSoft }]}>
                  <Text style={[styles.faqAnswer, { color: tokens.colors.text }]}>{item.a}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Ainda precisa de ajuda?</Text>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }]}><Text style={[styles.text, { color: tokens.colors.text }]}>Nossa equipe está pronta para ajudar você</Text></View>
        <View style={{ marginTop: 8 }}>
          <TouchableOpacity style={[styles.action, { borderColor: tokens.colors.primary }]} onPress={openWhatsApp}>
            <Text style={[styles.actionText, { color: tokens.colors.primary }]}>Falar no WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </View>

      
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '600', letterSpacing: 0.2, marginBottom: 8 },
  card: { borderRadius: 12, padding: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 4 },
  cardList: { borderRadius: 12, padding: 16, borderWidth: 1, gap: 8, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 6, elevation: 2 },
  text: {},
  faqBox: { borderWidth: 1, borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 6, elevation: 2 },
  faqHeader: { paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQuestion: { fontSize: 14, fontWeight: '600', flex: 1 },
  faqToggle: { fontSize: 18, paddingLeft: 12 },
  faqAnswerBox: { borderTopWidth: 1, paddingHorizontal: 12, paddingVertical: 12 },
  faqAnswer: { fontSize: 13 },
  action: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  actionText: { fontSize: 12, fontWeight: '600' },
});
