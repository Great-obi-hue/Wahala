import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import { Logo } from './components/ui.jsx'
import Feed from './pages/Feed.jsx'
import Lessons from './pages/Lessons.jsx'
import Post from './pages/Post.jsx'
import Pulse from './pages/Pulse.jsx'
import EventPage from './pages/EventPage.jsx'
import Circles from './pages/Circles.jsx'
import CircleDetail from './pages/CircleDetail.jsx'
import Chat from './pages/Chat.jsx'
import Thread from './pages/Thread.jsx'
import Notifications from './pages/Notifications.jsx'
import Profile from './pages/Profile.jsx'
import StoryPage from './pages/StoryPage.jsx'
import Ideas from './pages/Ideas.jsx'
import Admin from './pages/Admin.jsx'
import About from './pages/About.jsx'
import Settings from './pages/Settings.jsx'
import Login from './pages/Login.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import Legal from './pages/Legal.jsx'

export default function App() {
  const { status } = useAuth()
  if (status === 'loading') return <div className="splash"><Logo size={56} /></div>
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Login signup />} />
      <Route path="/forgot" element={<ForgotPassword />} />
      <Route path="/terms" element={<Legal kind="terms" />} />
      <Route path="/privacy" element={<Legal kind="privacy" />} />
      <Route path="/public-data" element={<Legal kind="public" />} />
      <Route path="/guidelines" element={<Legal kind="guidelines" />} />
      <Route path="/safety" element={<Legal kind="safety" />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Feed />} />
        <Route path="/lessons" element={<Lessons />} />
        <Route path="/post" element={<Post />} />
        <Route path="/pulse" element={<Pulse />} />
        <Route path="/events/:id" element={<EventPage />} />
        <Route path="/circles" element={<Circles />} />
        <Route path="/circles/:id" element={<CircleDetail />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/chat/new/:userId" element={<Thread />} />
        <Route path="/chat/:id" element={<Thread />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/u/:id" element={<Profile />} />
        <Route path="/me" element={<Profile self />} />
        <Route path="/ideas" element={<Ideas />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/about" element={<About />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/story/:id" element={<StoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
