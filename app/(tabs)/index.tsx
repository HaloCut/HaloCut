import React, { useState, useEffect } from 'react';
import { View, Text, Button, Alert, StyleSheet, TouchableOpacity, Image, TextInput } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as VideoThumbnails from 'expo-video-thumbnails';
import * as Sharing from 'expo-sharing';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import DraggableFlatList, { ScaleDecorator } from 'react-native-draggable-flatlist';

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function Index() {
  const [videos, setVideos] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [duration, setDuration] = useState(0);

  const selectedVideo = videos.find((v) => v.id === selectedId);
  const selectedUri = selectedVideo ? selectedVideo.uri : null;

  const player = useVideoPlayer(selectedUri, (player) => {
    player.loop = false;
  });

  useEffect(() => {
    if (!selectedUri) return;
    const interval = setInterval(() => {
      if (player.duration) {
        setDuration(player.duration);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [selectedUri, player]);

  const handleImport = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to your videos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
    });

    if (!result.canceled) {
      const videoUri = result.assets[0].uri;
      let thumbnailUri = null;

      try {
        const thumb = await VideoThumbnails.getThumbnailAsync(videoUri, { time: 1000 });
        thumbnailUri = thumb.uri;
      } catch (e) {
        console.log('Thumbnail generation failed:', e);
      }

      const newId = Date.now().toString();
      const newVideo = {
        id: newId,
        uri: videoUri,
        thumbnail: thumbnailUri,
        name: 'Clip',
        caption: '',
      };
      setVideos((prev) => [...prev, newVideo]);
      setSelectedId(newId);
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Clip', 'Are you sure you want to remove this clip?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setVideos((prev) => prev.filter((v) => v.id !== id));
          if (selectedId === id) setSelectedId(null);
        },
      },
    ]);
  };

  const startEditing = (item) => {
    setEditingId(item.id);
    setEditingText(item.name);
  };

  const saveEditing = (id) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === id ? { ...v, name: editingText || 'Clip' } : v))
    );
    setEditingId(null);
  };

  const updateCaption = (text) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === selectedId ? { ...v, caption: text } : v))
    );
  };

  const handleShare = async () => {
    if (!selectedUri) return;
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      Alert.alert('Not available', 'Sharing is not available on this device.');
      return;
    }
    try {
      await Sharing.shareAsync(selectedUri);
    } catch (e) {
      Alert.alert('Error', 'Could not share this video.');
      console.log('Share error:', e);
    }
  };

  const renderItem = ({ item, drag, isActive }) => (
    <ScaleDecorator>
      <View style={styles.thumbnailWrapper}>
        <TouchableOpacity
          style={styles.thumbnailBox}
          onPress={() => setSelectedId(item.id)}
          onLongPress={drag}
          disabled={isActive}
        >
          {item.thumbnail ? (
            <Image source={{ uri: item.thumbnail }} style={styles.thumbnailImage} />
          ) : (
            <Text style={styles.thumbnailText}>Clip</Text>
          )}
        </TouchableOpacity>

        {editingId === item.id ? (
          <TextInput
            style={styles.nameInput}
            value={editingText}
            onChangeText={setEditingText}
            onSubmitEditing={() => saveEditing(item.id)}
            onBlur={() => saveEditing(item.id)}
            autoFocus
          />
        ) : (
          <TouchableOpacity onPress={() => startEditing(item)}>
            <Text style={styles.nameLabel} numberOfLines={1}>{item.name}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDelete(item.id)}
        >
          <Text style={styles.deleteText}>X</Text>
        </TouchableOpacity>
      </View>
    </ScaleDecorator>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <Text style={styles.title}>Video Editor</Text>
        <Button title="Import Video" onPress={handleImport} />

        {selectedVideo && (
          <>
            <View style={styles.videoWrapper}>
              <VideoView
                style={styles.video}
                player={player}
                allowsFullscreen
                allowsPictureInPicture
              />
              {selectedVideo.caption.length > 0 && (
                <View style={styles.captionOverlay} pointerEvents="none">
                  <Text style={styles.captionText}>{selectedVideo.caption}</Text>
                </View>
              )}
            </View>

            <TextInput
              style={styles.captionInput}
              placeholder="Add a caption..."
              placeholderTextColor="#999"
              value={selectedVideo.caption}
              onChangeText={updateCaption}
            />

            <Text style={styles.durationText}>Duration: {formatTime(duration)}</Text>
            <View style={styles.buttonRow}>
              <View style={styles.buttonHalf}>
                <Button title="Play" onPress={() => player.play()} />
              </View>
              <View style={styles.buttonHalf}>
                <Button title="Share" onPress={handleShare} />
              </View>
            </View>
          </>
        )}

        <Text style={styles.subtitle}>Your Videos: {videos.length} - hold and drag to reorder</Text>
        <DraggableFlatList
          data={videos}
          onDragEnd={(result) => setVideos(result.data)}
          keyExtractor={(item) => item.id}
          horizontal
          renderItem={renderItem}
        />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 60, paddingHorizontal: 16 },
  title: { fontSize: 18, marginBottom: 16, textAlign: 'center' },
  subtitle: { fontSize: 12, marginTop: 20, marginBottom: 8, color: '#888' },
  videoWrapper: { width: '100%', height: 250, marginTop: 16, position: 'relative' },
  video: { width: '100%', height: '100%' },
  captionOverlay: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  captionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    textAlign: 'center',
  },
  captionInput: {
    borderWidth: 1,
    borderColor: '#555',
    borderRadius: 6,
    padding: 8,
    marginTop: 8,
    color: '#fff',
  },
  durationText: { color: '#fff', textAlign: 'center', marginTop: 6, marginBottom: 6 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between' },
  buttonHalf: { flex: 1, marginHorizontal: 4 },
  thumbnailWrapper: { marginRight: 8, position: 'relative', width: 80 },
  thumbnailBox: { width: 80, height: 80, backgroundColor: '#ddd', justifyContent: 'center', alignItems: 'center', borderRadius: 8, overflow: 'hidden' },
  thumbnailImage: { width: '100%', height: '100%' },
  thumbnailText: { fontSize: 12 },
  nameLabel: { fontSize: 11, textAlign: 'center', marginTop: 4, color: '#fff' },
  nameInput: { fontSize: 11, textAlign: 'center', marginTop: 4, color: '#fff', borderBottomWidth: 1, borderBottomColor: '#fff' },
  deleteButton: { position: 'absolute', top: -6, right: -6, backgroundColor: '#8B8B83', width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  deleteText: { color: 'white', fontSize: 14, fontWeight: 'bold' },
});