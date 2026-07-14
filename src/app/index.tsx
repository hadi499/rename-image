import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { StorageAccessFramework } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as NavigationBar from 'expo-navigation-bar';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState('');
  const [savedFolderUri, setSavedFolderUri] = useState<string | null>(null);

  useEffect(() => {
    // Memuat folder tersimpan saat aplikasi dibuka
    const loadFolder = async () => {
      try {
        const uri = await AsyncStorage.getItem('saved_folder_uri');
        if (uri) {
          setSavedFolderUri(uri);
        }
      } catch (e) {
        console.error("Gagal memuat folder dari storage", e);
      }
    };
    loadFolder();
  }, []);

  // Ubah navigation bar sesuai background layar
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    if (photoUri) {
      // Layar preview: background hitam -> tombol navigation bar terang
      NavigationBar.setStyle('light');
    } else {
      // Homepage: background putih -> tombol navigation bar gelap
      NavigationBar.setStyle('dark');
    }
  }, [photoUri]);

  const takePhoto = async () => {
    try {
      // Meminta izin kamera terlebih dahulu (opsional tapi disarankan)
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();

      if (permissionResult.granted === false) {
        Alert.alert('Izin Ditolak', 'Anda perlu memberikan izin kamera untuk mengambil foto.');
        return;
      }

      // Membuka kamera bawaan perangkat
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false, // Set ke true jika ingin fitur crop foto
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Gagal membuka kamera:", error);
      Alert.alert("Error", "Gagal membuka kamera bawaan perangkat.");
    }
  };

  const savePhoto = async () => {
    if (!photoUri || !photoName) return;

    // Ganti spasi dengan underscore dan pastikan berakhiran .jpg
    let safeName = photoName.trim().replace(/\s+/g, '_');
    if (!safeName.toLowerCase().endsWith('.jpg') && !safeName.toLowerCase().endsWith('.jpeg')) {
      safeName += '.jpg';
    }

    try {
      if (Platform.OS === 'android') {
        let targetFolderUri = savedFolderUri;

        // Jika belum ada folder tersimpan, minta izin
        if (!targetFolderUri) {
          const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync();

          if (permissions.granted) {
            targetFolderUri = permissions.directoryUri;
            setSavedFolderUri(targetFolderUri);
            await AsyncStorage.setItem('saved_folder_uri', targetFolderUri);
          } else {
            Alert.alert("Info", "Penyimpanan dibatalkan karena folder tidak dipilih.");
            return;
          }
        }

        try {
          // Membuat file di folder yang dipilih
          const newFileUri = await StorageAccessFramework.createFileAsync(
            targetFolderUri,
            safeName,
            'image/jpeg'
          );

          // Membaca gambar yang difoto (dalam format Base64) dan menulisnya ke file baru
          const base64Data = await FileSystem.readAsStringAsync(photoUri, { encoding: FileSystem.EncodingType.Base64 });
          await FileSystem.writeAsStringAsync(newFileUri, base64Data, { encoding: FileSystem.EncodingType.Base64 });

          Alert.alert("Sukses", `Foto berhasil disimpan! Silakan cek galeri Anda.`);

          // Kembali ke beranda
          setPhotoUri(null);
          setPhotoName('');
        } catch (writeError: any) {
          console.error("Gagal menulis file:", writeError);
          // Reset memori folder jika gagal (mungkin dihapus pengguna atau izin hilang)
          setSavedFolderUri(null);
          await AsyncStorage.removeItem('saved_folder_uri');

          if (writeError.message && writeError.message.includes("isn't writable")) {
            Alert.alert(
              "Akses Ditolak Android",
              "Folder yang tersimpan tidak dapat ditulisi. Silakan klik 'Simpan Foto' lagi untuk memilih folder baru (Pilih 'Pictures' atau 'DCIM')."
            );
          } else {
            Alert.alert("Error", "Gagal menyimpan ke folder yang tersimpan. Pengaturan folder telah direset, silakan coba simpan lagi.");
          }
        }
      } else {
        // Fallback untuk Web/iOS
        const sourceFile = new File(photoUri);
        const destinationFile = new File(Paths.document, `${safeName}.jpg`);
        await sourceFile.move(destinationFile);

        if (Platform.OS === 'web') {
          window.alert(`Foto berhasil disimpan sebagai ${safeName}.jpg!`);
        } else {
          Alert.alert("Sukses", `Foto berhasil disimpan sebagai ${safeName}.jpg!`);
        }

        // Kembali ke beranda
        setPhotoUri(null);
        setPhotoName('');
      }
    } catch (e) {
      Alert.alert("Error", "Terjadi kesalahan yang tidak terduga saat menyimpan.");
      console.error(e);
    }
  };

  const sharePhoto = async () => {
    if (!photoUri || !photoName) return;

    let safeName = photoName.trim().replace(/\s+/g, '_');
    if (!safeName.toLowerCase().endsWith('.jpg') && !safeName.toLowerCase().endsWith('.jpeg')) {
      safeName += '.jpg';
    }

    try {
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert("Error", "Fitur berbagi tidak tersedia di perangkat ini.");
        return;
      }

      // Copy file temporarily to cache with the new name so it gets shared properly
      const localUri = `${FileSystem.cacheDirectory}${safeName}`;
      await FileSystem.copyAsync({
        from: photoUri,
        to: localUri,
      });

      await Sharing.shareAsync(localUri, {
        mimeType: 'image/jpeg',
        dialogTitle: 'Bagikan Foto'
      });
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Gagal membagikan foto.");
    }
  };

  const cancelPhoto = () => {
    setPhotoUri(null);
    setPhotoName('');
  };

  if (photoUri) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <SafeAreaView style={styles.container}>
          <Image source={{ uri: photoUri }} style={styles.previewImage} />

          <ThemedView style={styles.renameContainer}>
            <TextInput
              style={styles.input}
              placeholder="Masukkan nama foto..."
              placeholderTextColor="#999"
              value={photoName}
              onChangeText={setPhotoName}
            />

            <View style={styles.actionRow}>
              <TouchableOpacity style={[styles.actionButton, styles.retakeButton]} onPress={cancelPhoto}>
                <Text style={styles.buttonText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.shareButton, !photoName && styles.disabledButton]}
                onPress={sharePhoto}
                disabled={!photoName}
              >
                <Text style={styles.buttonText}>Bagikan</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.saveButton, !photoName && styles.disabledButton]}
                onPress={savePhoto}
                disabled={!photoName}
              >
                <Text style={styles.buttonText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </ThemedView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView style={styles.homeContainer}>
      <Image
        source={require('@/assets/images/icon.jpg')}
        style={styles.homeLogo}
      />

      <ThemedText style={styles.title}>Rename Image</ThemedText>

      <ThemedText style={styles.description}>
        Tekan tombol di bawah untuk membuka kamera bawaan perangkat Anda.
      </ThemedText>

      <TouchableOpacity style={styles.button} onPress={takePhoto}>
        <Text style={styles.buttonText}>Ambil Foto</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  homeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },
  homeLogo: {
    width: 150,
    height: 150,
    marginBottom: 30,
    borderRadius: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
    padding: 10,
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 40,
  },
  previewImage: {
    flex: 1,
    width: '100%',
    resizeMode: 'contain',
  },
  renameContainer: {
    padding: Spacing.four,
    gap: Spacing.three,
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#fff',
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  actionButton: {
    flex: 1,
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retakeButton: {
    backgroundColor: '#ff4444',
  },
  shareButton: {
    backgroundColor: '#007AFF',
  },
  saveButton: {
    backgroundColor: '#00C851',
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  button: {
    backgroundColor: '#0d74ce',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 30,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  }
});
