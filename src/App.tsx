import { Route, Routes } from 'react-router-dom'
import { Home } from './ui/Home'
import { ProjectPage } from './ui/ProjectPage'

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/work/:id" element={<ProjectPage />} />
        <Route path="*" element={<ProjectPage />} />
      </Routes>
    </>
  )
}
