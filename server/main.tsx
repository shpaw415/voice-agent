import {PluginProvider,useTheme,useLanguage} from "@open-bot/plugin-react"
import {App} from "@open-bot/plugin-ui"
import {createRoot} from "react-dom/client"
import {useLayoutEffect} from "react"
import {VoiceSurface,DashboardCard} from "./voice-surface"
import "./styles.css"

function Screen(){
  const theme=useTheme()
  const language=useLanguage()
  useLayoutEffect(()=>{
    document.title="Voice Agent"
    document.documentElement.dataset.theme=theme?.mode||"light"
  },[theme?.mode])
  const Surface=window.location.pathname.replace(/\/+$/,"").endsWith("/voice-card")?DashboardCard:VoiceSurface
  return <App theme={theme} language={language}><Surface language={language}/></App>
}
createRoot(document.getElementById("root")!).render(<PluginProvider><Screen/></PluginProvider>)
