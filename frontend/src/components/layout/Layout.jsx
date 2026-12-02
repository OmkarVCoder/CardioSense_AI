import React from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'

function Layout() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <div className="expo-dot-bg pointer-events-none fixed inset-0 -z-20 opacity-40 dark:opacity-35" />
      <div className="pointer-events-none fixed -right-40 top-20 -z-10 h-96 w-96 rounded-full bg-primary-500/10 blur-3xl dark:bg-aqua-500/10" />
      <div className="pointer-events-none fixed -left-40 bottom-10 -z-10 h-96 w-96 rounded-full bg-pulse-500/10 blur-3xl dark:bg-pulse-500/10" />
      <Navbar />
      <main className="flex-1 pt-20">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Layout
