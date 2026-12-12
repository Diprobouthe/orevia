import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Admin from "./pages/Admin";
import Eat from "./pages/Eat";
import GroupInvite from "./pages/GroupInvite";
import GroupManagement from "./pages/GroupManagement";
import Home from "./pages/Home";
import Me from "./pages/Me";
import Photos from "./pages/Photos";
import Routes from "./pages/Routes";
import Stay from "./pages/Stay";
import ShelterDirectory from "./pages/ShelterDirectory";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={ShelterDirectory} />
      <Route path={"/shelters/:slug"} component={Home} />
      <Route path={"/shelters/:slug/stay"} component={Stay} />
      <Route path={"/shelters/:slug/eat"} component={Eat} />
      <Route path={"/shelters/:slug/group-management"} component={GroupManagement} />
      <Route path={"/shelters/:slug/group/:token"} component={GroupInvite} />
      <Route path={"/shelters/:slug/routes"} component={Routes} />
      <Route path={"/shelters/:slug/photos"} component={Photos} />
      <Route path={"/shelters/:slug/me"} component={Me} />
      <Route path={"/shelters/:slug/admin"} component={Admin} />
      <Route path={"/stay"} component={Stay} />
      <Route path={"/eat"} component={Eat} />
      <Route path={"/group-management"} component={GroupManagement} />
      <Route path={"/group/:token"} component={GroupInvite} />
      <Route path={"/routes"} component={Routes} />
      <Route path={"/photos"} component={Photos} />
      <Route path={"/me"} component={Me} />
      <Route path={"/admin"} component={Admin} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
