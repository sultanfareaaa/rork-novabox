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
    </Drawer>
  );
}
