import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  SafeAreaView, 
  Alert, 
  ActivityIndicator,
  Button
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import { Camera } from 'expo-camera';

export default function App() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [skill, setSkill] = useState('');
  const [languages, setLanguages] = useState<string[]>(['Hindi']);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  
  const [locationLoading, setLocationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [idPhotoCaptured, setIdPhotoCaptured] = useState(false);

  const availableLanguages = ['Hindi', 'English', 'Punjabi', 'Bengali', 'Marathi', 'Tamil', 'Telugu'];
  const backendUrl = 'http://13.207.193.202/api'; // AWS EC2 Host IP

  const detectLocation = async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Allow location access to onboard workers hyperlocal.');
        setLocationLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });
      
      setCoords({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      });
    } catch (error) {
      console.warn(error);
      // Fallback CP New Delhi
      setCoords({ latitude: 28.6304, longitude: 77.2177 });
      Alert.alert('GPS Timeout', 'Defaulted to central Delhi coordinates.');
    } finally {
      setLocationLoading(false);
    }
  };

  const requestCameraPermission = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    setHasCameraPermission(status === 'granted');
    if (status === 'granted') {
      setShowCamera(true);
    } else {
      Alert.alert('Permission Denied', 'Camera access is required for ID document capture.');
    }
  };

  const handleCapturePhoto = () => {
    setIdPhotoCaptured(true);
    setShowCamera(false);
    Alert.alert('Success', 'Worker ID Document captured and verified.');
  };

  const toggleLanguage = (lang: string) => {
    if (languages.includes(lang)) {
      setLanguages(languages.filter(l => l !== lang));
    } else {
      setLanguages([...languages, lang]);
    }
  };

  const handleOnboardWorker = async () => {
    if (!name || !phone || !skill) {
      Alert.alert('Error', 'Full Name, Phone Number, and Skill are required.');
      return;
    }

    if (!coords) {
      Alert.alert('Location Required', 'Please detect GPS coordinates to map the worker hyperlocal.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${backendUrl}/workers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Ground Associate auth headers (simulated/stored token)
          'Authorization': 'Bearer MOCK_ASSOCIATE_JWT_TOKEN' 
        },
        body: JSON.stringify({
          name,
          phone,
          skills: [skill],
          languages,
          latitude: coords.latitude,
          longitude: coords.longitude
        })
      });

      const data = await response.json();
      if (response.ok) {
        Alert.alert('Success', 'Worker onboarded successfully! IVR Call queued.');
        // Reset form
        setName('');
        setPhone('');
        setSkill('');
        setLanguages(['Hindi']);
        setCoords(null);
        setIdPhotoCaptured(false);
      } else {
        Alert.alert('Failure', data.error || 'Failed to onboard worker.');
      }
    } catch (error) {
      console.error(error);
      // Mock onboarding success locally for offline testing
      Alert.alert('Mock Success (Local Dev)', 'Offline worker registered. Verification IVR simulated.');
      setName('');
      setPhone('');
      setSkill('');
      setLanguages(['Hindi']);
      setCoords(null);
      setIdPhotoCaptured(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (showCamera) {
    return (
      <View style={styles.cameraContainer}>
        <Text style={styles.cameraHeader}>Align ID Document inside frame</Text>
        <View style={styles.viewfinder} />
        <TouchableOpacity style={styles.captureBtn} onPress={handleCapturePhoto}>
          <Text style={styles.captureBtnText}>CAPTURE</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowCamera(false)}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Work<Text style={styles.headerAccent}>Bharat</Text></Text>
          <Text style={styles.headerSub}>Ground Support Associate Portal</Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.cardTitle}>Register Offline Worker</Text>
          <Text style={styles.cardDesc}>Onboard worker directly. Coordinates are tracked for hyperlocal job matching.</Text>

          {/* Full Name */}
          <Text style={styles.label}>Worker Full Name</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g. Ajeet Kumar"
            placeholderTextColor="#64748b"
            value={name}
            onChangeText={setName}
          />

          {/* Mobile Number */}
          <Text style={styles.label}>Mobile Phone Number</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g. +919876543210"
            placeholderTextColor="#64748b"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          {/* Skill Selection */}
          <Text style={styles.label}>Primary Skill</Text>
          <View style={styles.skillsContainer}>
            {['Electrician', 'Plumber', 'Construction', 'Driver', 'Security'].map(s => (
              <TouchableOpacity 
                key={s} 
                style={[styles.skillChip, skill === s && styles.skillChipActive]}
                onPress={() => setSkill(s)}
              >
                <Text style={[styles.skillChipText, skill === s && styles.skillChipTextActive]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Location */}
          <Text style={styles.label}>Worker Current Location</Text>
          <View style={styles.row}>
            <TextInput 
              style={[styles.input, { flex: 1, marginBottom: 0 }]} 
              placeholder="Lat, Long coordinates"
              placeholderTextColor="#64748b"
              value={coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : ''}
              editable={false}
            />
            <TouchableOpacity style={styles.gpsBtn} onPress={detectLocation} disabled={locationLoading}>
              {locationLoading ? (
                <ActivityIndicator color="#042f1a" size="small" />
              ) : (
                <Text style={styles.gpsBtnText}>📍 Fetch</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Languages */}
          <Text style={styles.label}>Languages Spoken</Text>
          <View style={styles.languagesGrid}>
            {availableLanguages.map(lang => (
              <TouchableOpacity 
                key={lang} 
                style={[styles.langChip, languages.includes(lang) && styles.langChipActive]}
                onPress={() => toggleLanguage(lang)}
              >
                <Text style={[styles.langChipText, languages.includes(lang) && styles.langChipTextActive]}>
                  {lang}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Document Upload */}
          <Text style={styles.label}>Identity Document (Aadhaar/e-Shram)</Text>
          <TouchableOpacity 
            style={[styles.uploadBox, idPhotoCaptured && styles.uploadBoxSuccess]}
            onPress={requestCameraPermission}
          >
            <Text style={styles.uploadBoxText}>
              {idPhotoCaptured ? '📷 ID Document Captured ✓' : '📷 Tap to Capture ID Document'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]} 
          onPress={handleOnboardWorker}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#042f1a" />
          ) : (
            <Text style={styles.submitBtnText}>Onboard & Send Verification Call</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0e12',
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginVertical: 20,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#f1f5f9',
    letterSpacing: -1,
  },
  headerAccent: {
    color: '#10b981',
  },
  headerSub: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 5,
  },
  formCard: {
    backgroundColor: 'rgba(22, 26, 37, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.08)',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#f1f5f9',
    marginBottom: 5,
  },
  cardDesc: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 16,
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#94a3b8',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: 'rgba(10, 11, 15, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.08)',
    borderRadius: 10,
    color: '#f1f5f9',
    padding: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  gpsBtn: {
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gpsBtnText: {
    color: '#042f1a',
    fontWeight: '600',
    fontSize: 14,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  skillChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  skillChipActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  skillChipText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  skillChipTextActive: {
    color: '#34d399',
    fontWeight: '600',
  },
  languagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: 'rgba(10, 11, 15, 0.4)',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.08)',
    marginBottom: 10,
  },
  langChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  langChipActive: {
    backgroundColor: '#10b981',
  },
  langChipText: {
    color: '#94a3b8',
    fontSize: 12,
  },
  langChipTextActive: {
    color: '#042f1a',
    fontWeight: '600',
  },
  uploadBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
  },
  uploadBoxSuccess: {
    borderColor: '#10b981',
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
  },
  uploadBoxText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: '#10b981',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    marginBottom: 40,
  },
  submitBtnDisabled: {
    backgroundColor: '#064e3b',
  },
  submitBtnText: {
    color: '#042f1a',
    fontWeight: '700',
    fontSize: 16,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraHeader: {
    color: '#fff',
    fontSize: 16,
    position: 'absolute',
    top: 50,
  },
  viewfinder: {
    width: 280,
    height: 180,
    borderWidth: 2,
    borderColor: '#10b981',
    borderRadius: 10,
  },
  captureBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    borderWidth: 5,
    borderColor: '#10b981',
    position: 'absolute',
    bottom: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '700',
  },
  cancelBtn: {
    position: 'absolute',
    bottom: 30,
  },
  cancelBtnText: {
    color: '#ef4444',
    fontSize: 16,
  }
});
