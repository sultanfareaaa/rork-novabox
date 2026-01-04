import { Tabs } from "expo-router";
import React from "react";
import { View, StyleSheet } from "react-native";
import CustomTabBar from "@/components/CustomTabBar";

export default function TabLayout() {
  return (
    <View style={styles.container}>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          lazy: false,
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            lazy: false,
          }}
        />
        <Tabs.Screen name="photos" />
        <Tabs.Screen name="upload" />
        <Tabs.Screen name="videos" />
        <Tabs.Screen name="files" />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
