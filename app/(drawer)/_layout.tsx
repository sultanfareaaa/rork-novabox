import { Drawer } from "expo-router/drawer";
import CustomDrawer from "@/components/CustomDrawer";


export default function DrawerLayout() {
  return (
    <Drawer
      drawerContent={(props) => <CustomDrawer {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: {
          width: "80%",
          maxWidth: 320,
        },
        drawerType: "front",
        swipeEnabled: true,
        swipeEdgeWidth: 50,
        overlayColor: "rgba(0, 0, 0, 0.5)",
      }}
    >
      <Drawer.Screen
        name="(tabs)"
        options={{
          drawerLabel: "Home",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="settings"
        options={{
          drawerLabel: "Settings",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="trash"
        options={{
          drawerLabel: "Trash",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="analytics"
        options={{
          drawerLabel: "Analytics",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="offline"
        options={{
          drawerLabel: "Offline Files",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="vault"
        options={{
          drawerLabel: "Vault",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="earnings"
        options={{
          drawerLabel: "Earnings",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="cleaner"
        options={{
          drawerLabel: "Cleaner",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="scanner"
        options={{
          drawerLabel: "Scanner",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="backup"
        options={{
          drawerLabel: "Backup",
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="link-saver"
        options={{
          drawerLabel: "Link Saver",
          headerShown: false,
        }}
      />
    </Drawer>
  );
}
