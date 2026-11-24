<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '@/lib/api';
import { Banknote, Calendar, ScanBarcodeIcon, Tag } from 'lucide-vue-next';

const router = useRouter();
const user = ref(null);
const loading = ref(true);
const currentDate = new Intl.DateTimeFormat('en-UG', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
}).format(new Date());
const today = (() => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
})();

onMounted(async () => {
  try {
    const { data } = await api.get('/user');
    user.value = data;
  } catch (e) {
    // token invalid/expired — send back to login
    router.push('/login');
  } finally {
    loading.value = false;
  }
});
//route to path 
const goTo = (path)=> router.push(path);
</script>

<template>
  <div class="flex flex-col space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-lg text-gray-700 text-semibold gap-2 flex items-center ">
         <Calendar class="w-4 h-4"/> Today's Analysis
        </h2>
        <p class="mt-1 text-xl text-blue-600 font-semibold">{{ currentDate }}</p>
      </div>
      <div class="mt-4 flex items-end gap-3">
        <label class="flex flex-col gap-1 text-sm font-medium text-gray-700">
            From
          <input type="date" :value="today" class="w-full max-w-[200px] rounded-sm border border-gray-400 px-4 py-2 text-xs">
        </label>
        <label class="flex flex-col gap-1 text-sm font-medium text-gray-700">
            To
          <input type="date" :value="today" class="w-full max-w-[200px] rounded-sm border border-gray-400 px-4 py-2 text-xs">
        </label>
      </div>
    </div>
    <div class="mt-2 grid grid-cols-3 gap-3">
      <div @click="goTo('/viewsales')"
       class="group flex items-center justify-between border border-gray-200 bg-white p-4 shadow-sm rounded-sm cursor-pointer transition-colors hover:bg-green-500">
        <div>
          <h2 class="text-gray-500 transition-colors group-hover:text-white">Sales</h2>
          <p class="text-xl text-gray-600 transition-colors group-hover:text-white">UGX 0</p>
        </div>
        <div class="rounded-full bg-emerald-500 p-3 text-emerald-600">
          <Banknote class="h-8 w-8 text-white" />
        </div>
      </div>
      <div  @click="goTo('/purchases')"
      class="group flex items-center justify-between border border-gray-200 bg-white p-4 shadow-sm rounded-sm cursor-pointer transition-colors hover:bg-green-500">
        <div>
          <h2 class="text-gray-500 transition-colors group-hover:text-white">Purchases</h2>
          <p class="text-xl text-gray-600 transition-colors group-hover:text-white">UGX 0</p>
        </div>
        <div class="rounded-full bg-emerald-500 p-3 text-emerald-600">
          <ScanBarcodeIcon class="h-8 w-8 text-white" />
        </div>
      </div>
      <div @click="goTo('/expenses')"
      class="group flex items-center justify-between border border-gray-200 bg-white p-4 shadow-sm rounded-sm cursor-pointer transition-colors hover:bg-green-500">
        <div>
          <h2 class="text-gray-500 transition-colors group-hover:text-white">Expenses</h2>
          <p class="text-xl text-gray-600 transition-colors group-hover:text-white">UGX 0</p>
        </div>
        <div class="rounded-full bg-emerald-500 p-3 text-emerald-600">
          <Tag class="h-8 w-8 text-white" />
        </div>
      </div>
    </div>
  </div>
</template>
