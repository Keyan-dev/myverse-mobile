import { Tabs } from 'expo-router';
import React from 'react';
import { MVBottomTabBar } from '@/design/components';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <MVBottomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="finance" options={{ title: 'Finance' }} />
      <Tabs.Screen name="chat" options={{ title: 'Verse AI' }} />
      <Tabs.Screen name="diary" options={{ title: 'Diary' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
