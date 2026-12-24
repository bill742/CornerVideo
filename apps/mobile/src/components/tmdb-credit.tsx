import { Image } from "expo-image";
import { Text, View } from "react-native";
import { TMDB_NOTICE } from "@moviewatchlist/shared";

/** TMDB's logo and required notice, for the foot of a screen. */
function TmdbCredit() {
  return (
    <View className="mt-8 items-center gap-2 px-4 pb-4">
      <Image
        accessibilityLabel="TMDB"
        contentFit="contain"
        source={require("../../assets/images/tmdb-logo.svg")}
        style={{ height: 12, width: 92 }}
      />
      <Text className="text-center text-xs text-muted">{TMDB_NOTICE}</Text>
    </View>
  );
}

TmdbCredit.displayName = "TmdbCredit";

export { TmdbCredit };
