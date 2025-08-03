import { Camera, useCameraPermissions } from 'expo-camera';
import { useState, useRef, useEffect } from 'react';
import { Button, StyleSheet, Text, TouchableOpacity, View, Platform } from 'react-native';
import * as MediaLibrary from 'expo-media-library';

export default function App() {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [mediaLibraryPermission, requestMediaLibraryPermission] = MediaLibrary.usePermissions();
  const [isMirrored, setIsMirrored] = useState(true);
  const cameraRef = useRef(null);
  const videoRef = useRef(null); // For web video element
  const [stream, setStream] = useState(null); // For web camera stream
  const [webCameraActive, setWebCameraActive] = useState(false); // New state for web camera activation
  const [webcamError, setWebcamError] = useState(null); // New state for web camera errors

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (webCameraActive) {
        const getWebcam = async () => {
          try {
            const s = await navigator.mediaDevices.getUserMedia({ video: true });
            setStream(s);
            setWebcamError(null); // Clear any previous errors
          } catch (err) {
            console.error("Error accessing webcam: ", err);
            setWebcamError(err.message || 'Unknown camera error'); // Set the error message
            setWebCameraActive(false); // Deactivate if error
            setStream(null); // Clear stream on error
          }
        };
        getWebcam();
      } else {
        // If webCameraActive is false, and there's an existing stream, stop it
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
          setStream(null); // Clear the stream state
        }
      }
    }
  }, [Platform.OS, webCameraActive]);

  // Effect to assign stream to video element once both are available
  useEffect(() => {
    if (Platform.OS === 'web' && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [Platform.OS, stream, videoRef.current]);

  const takePicture = async () => {
    if (Platform.OS === 'web') {
      if (videoRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        const ctx = canvas.getContext('2d');
        if (isMirrored) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = 'selfie.png';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } else if (cameraRef.current) {
      const photo = await cameraRef.current.takePictureAsync();
      await MediaLibrary.saveToLibraryAsync(photo.uri);
    }
  };

  async function requestAllPermissions() {
    if (Platform.OS === 'web') {
      setWebCameraActive(true); // Trigger webcam access on button click
      setWebcamError(null); // Clear error when retrying
    } else {
      await requestCameraPermission();
      await requestMediaLibraryPermission();
    }
  }

  let hasAllPermissions = false;
  if (Platform.OS === 'web') {
    hasAllPermissions = webCameraActive && stream !== null; // On web, permission is granted if stream is active
  } else {
    hasAllPermissions = cameraPermission && cameraPermission.granted && mediaLibraryPermission && mediaLibraryPermission.granted;
  }

  if (!hasAllPermissions) {
    // Permissions are not granted yet
    return (
      <View style={styles.permissionContainer}>
        <Text style={{ textAlign: 'center', marginBottom: 10 }}>
          We need your permission to show the camera and save photos.
        </Text>
        {webcamError && <Text style={styles.errorText}>{webcamError}</Text>}
        <Button onPress={requestAllPermissions} title="Grant Permissions" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          style={isMirrored ? styles.mirroredVideo : styles.video}
        />
      ) : (
        <Camera
          style={styles.camera}
          type="front"
          ref={cameraRef}
          mirror={isMirrored}
        />
      )}
      <View style={styles.buttonContainer}>
        <View style={{ flex: 1 }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <TouchableOpacity style={styles.captureButton} onPress={takePicture} />
        </View>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <TouchableOpacity style={styles.mirrorButton} onPress={() => setIsMirrored(!isMirrored)}>
            <Text style={styles.mirrorButtonText}>{isMirrored ? 'M' : 'R'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'black',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  camera: {
    flex: 1,
  },
  video: {
    flex: 1,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  mirroredVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    transform: 'scaleX(-1)',
  },
  buttonContainer: {
    flex: 1,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    margin: 20,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  captureButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'red',
    alignSelf: 'center',
    marginBottom: 20,
  },
  mirrorButton: {
    alignSelf: 'center',
    marginBottom: 20,
  },
  mirrorButtonText: {
    fontSize: 60,
    color: 'white',
  },
  errorText: {
    color: 'red',
    marginTop: 10,
    textAlign: 'center',
  },
});
