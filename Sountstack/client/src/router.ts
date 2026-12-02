import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '@/views/HomeView.vue';
import ForgotPasswordView from '@/views/ForgotPasswordView.vue';
import FriendsView from '@/views/FriendsView.vue';
import LandingView from '@/views/LandingView.vue';
import LoginView from '@/views/LoginView.vue';
import ResetPasswordView from '@/views/ResetPasswordView.vue';
import SignupView from '@/views/SignupView.vue';

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'landing', component: LandingView },
    { path: '/app', name: 'home', component: HomeView },
    { path: '/friends', name: 'friends', component: FriendsView },
    { path: '/login', name: 'login', component: LoginView, meta: { layout: 'auth' } },
    { path: '/signup', name: 'signup', component: SignupView, meta: { layout: 'auth' } },
    { path: '/forgot-password', name: 'forgot-password', component: ForgotPasswordView, meta: { layout: 'auth' } },
    { path: '/reset-password', name: 'reset-password', component: ResetPasswordView, meta: { layout: 'auth' } },
    { path: '/:pathMatch(.*)*', redirect: { name: 'landing' } }
  ]
});
