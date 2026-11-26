<script setup></script>
<template>
    <div class="min-h-screen w-full">
        <div class="h-full max-auto flex-col pb-5 p-2">
            <div class="flex items-center justify-between border-b border-gray-400 px-2 py-1">
                <div>
                    <h2 class="font-medium uppercase flex items-center gap-2 text-xl">Expenses</h2>
                </div>
                <div class="font-medium text-sm">
                    <router-link to="/dashboard" class="cursor-pointer">Dashboard</router-link>
                    <span class="text-gray-400">/ Expenses</span>
                </div>
            </div>
        </div>
    </div>
</template>