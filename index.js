// App entry. Loads the app safely: if anything fails while starting,
// it hides the splash screen and shows the error on screen instead of
// freezing on the logo, so it can be screenshotted and fixed.
import { registerRootComponent } from 'expo';
import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

let App = null;
let loadError = null;
try {
  App = require('./App').default;
} catch (e) {
  loadError = e;
}

let reportGlobal = null;
let pendingGlobal = null;
if (global.ErrorUtils && global.ErrorUtils.setGlobalHandler) {
  const prev = global.ErrorUtils.getGlobalHandler && global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((error, isFatal) => {
    if (reportGlobal) reportGlobal(error);
    else pendingGlobal = error;
    if (!isFatal && prev) prev(error, isFatal);
  });
}

function ErrorScreen({ error }) {
  const msg = String((error && (error.message || error)) || 'Unknown error');
  const stack = String((error && error.stack) || '').split('\n').slice(0, 12).join('\n');
  return (
    <View style={{ flex: 1, backgroundColor: '#000', paddingTop: 70, paddingHorizontal: 20 }}>
      <Text style={{ color: '#FFD100', fontSize: 22, fontWeight: '800', marginBottom: 12 }}>
        Startup error
      </Text>
      <Text style={{ color: '#fff', fontSize: 14, marginBottom: 12 }}>
        Screenshot this screen and send it to Claude.
      </Text>
      <ScrollView>
        <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 10 }}>{msg}</Text>
        <Text style={{ color: '#aaa', fontSize: 12 }}>{stack}</Text>
      </ScrollView>
    </View>
  );
}

class Boundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? <ErrorScreen error={this.state.error} /> : this.props.children;
  }
}

function Root() {
  const [globalError, setGlobalError] = React.useState(pendingGlobal);
  React.useEffect(() => {
    reportGlobal = setGlobalError;
    SplashScreen.hideAsync().catch(() => {});
    return () => {
      reportGlobal = null;
    };
  }, []);
  if (loadError) return <ErrorScreen error={loadError} />;
  if (globalError) return <ErrorScreen error={globalError} />;
  return (
    <Boundary>
      <App />
    </Boundary>
  );
}

registerRootComponent(Root);
