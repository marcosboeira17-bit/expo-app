
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  StyleSheet,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  valor: string;
  onChange: (valor: string) => void;
};

export default function CampoData({ valor, onChange }: Props) {
  const [aberto, setAberto] = useState(false);

  function formatarData(data: Date) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  const dataSelecionada = valor
    ? new Date(`${valor}T12:00:00`)
    : new Date();

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Data de entrega</Text>

      {Platform.OS === 'web' ? (
        <input
          type="date"
          value={valor}
          onChange={(e) => onChange(e.currentTarget.value)}
          style={{
            width: '100%',
            height: 48,
            padding: 12,
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            fontSize: 15,
            boxSizing: 'border-box',
          }}
        />
      ) : (
        <>
          <TouchableOpacity
            style={styles.campo}
            onPress={() => setAberto(true)}
          >
            <Text style={styles.texto}>
              {valor
                ? dataSelecionada.toLocaleDateString('pt-BR')
                : 'Selecione a data'}
            </Text>
            <Ionicons
              name="calendar-outline"
              size={22}
              color="#0d47a1"
            />
          </TouchableOpacity>

          {aberto && (
            <DateTimePicker
              value={dataSelecionada}
              mode="date"
              display="default"
              onChange={(evento, data) => {
                setAberto(false);

                if (evento.type === 'set' && data) {
                  onChange(formatarData(data));
                }
              }}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 15,
  },
  label: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 7,
  },
  campo: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  texto: {
    fontSize: 15,
    color: '#334155',
  },
});
