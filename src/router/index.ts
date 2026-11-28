import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'launcher', component: () => import('@/views/LauncherView.vue') },
    {
      path: '/tool/:id',
      name: 'tool',
      component: () => import('@/views/ToolHostView.vue'),
      props: true
    },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

export default router
