<script setup>
import { onMounted, reactive,ref } from 'vue';
import { Lock, Plus, SquarePen, Trash2 } from 'lucide-vue-next';
import api from '@/lib/api';
import toast from '@tsirosgeorge/toastnotification';

const systemUsers = ref([])
const saving = ref(false)
const loading = ref(false)
const deleting =ref(false)

const showModal = ref(false)
const showDeleteModal = ref(false)
const isEditingForm = ref(false)
const editingId =ref(null)
const userToDelete =ref(null)

const form = reactive({
    name:'',
    contact:'',
    email:'',
    username:'',
    role:'',
    password:'',
})

onMounted(()=>{
    fetchsystemUsers();
});

async function fetchsystemUsers(){ 
    loading.value = true

    try{
        const {data} = await api.get(`/system-users`);
        systemUsers.value = data;
    }catch(error){
        console.error('Failed to fetch system users',error);
        toast.error('Failed to fetch system users, Please try again later.');
    }finally{
        loading.value = false
    }
}

function resetForm(){
    form.name = '';
    form.email = '';
    form.contact = '';
    form.role = '';
    form.password = '';
    form.username = '';
}

function addNewUser(){
    resetForm();
    editingId.value = null;
    isEditingForm.value = null;
    showModal.value = true;
}

function editUser(user){
    form.name = user.name || '';
    form.email = user.email || '';
    form.contact = user.contact || '';
    form.role = user.role || '';
    form.username = user.username || '';

    isEditingForm.value = true;
    editingId.value = user.id;
    showModal.value = true;
}

function closeModal(){
    showModal.value = false;
    resetForm();
}

function confirmDelete(u){
    userToDelete.value = u;
    showDeleteModal.value = true;
}

async function saveUser(){
    if(!form.name || !form.contact){
        alert('Please fill in these fields');
        return;
    }
    const payLoad={
        name:form.name,
        email:form.email,
        contact:String(form.contact ?? ''),
        username:form.username,
        password:form.password,
        role:form.role,
    }
    saving.value = true;
    try{
        if(isEditingForm.value){//editing mode
            const {data} = await api.post(`/system-users/${editingId.value}`,payLoad);//sends edited form data to the api
            const index = systemUsers.value.findIndex(u=>String(u.id) ===  String(editingId.value));//find the user's position in the local systemusers array
            if(index !== -1){//checks if user is found
                systemUsers.value[index] = {//replaces the usr in the list with a merged object
                    ...systemUsers.value[index],
                    ...payLoad,
                    ...(data?.user ?? data?.data?.user ?? {}),
                };
            } 
            toast.success('System User info updated successfully');
        }else{
            const {data} = await api.post('/system-users',payLoad);
            systemUsers.value.unshift(data);//adds the user tot he top list without reloading
            toast.success('System user registered successfully');
        }
        closeModal();
    }catch(error){
        console.error('Failed to save new system user',error);
        toast.error('Failed to save new system user');
    }finally{
        saving.value = false
    }
}
</script>
<template>
    <div class="min-h-screen w-full">
        <div class="h-full max-auto flex-col  pb-5 p-2">
            <div class="flex items-center justify-between  px-2 py-1">
                <div>
                    <h2 class="font-medium uppercase text-lg flex items-center gap-2">System Users</h2>
                </div>
                <div class="font-medium text-xs">
                    <router-link to="/dashboard" class="font-medium cursor-pointer">Dashboard</router-link>
                    <span class="text-gray-400">/ System Users</span>
                </div>
            </div>


            <div class="bg-white shadow-sm mt-2 rounded-sm">
                <div class="flex items-center justify-end p-4">
                    <button @click="addNewUser"
                    class="rounded-sm px-4 py-2 bg-green-500 shadow-sm text-xs font-medium border border-gray-200 text-white flex items-center justify-center gap-2 cursor-pointer">
                <Plus class="w-4 h-4"/>New System User</button>
                </div>
                <table class="w-full  mt-2 text-sm text-left">
                    <thead class="sticky z-10 top-0 tracking-wide text-xs text-black ">
                        <tr>
                            <td class="px-2 py-2 font-medium">#</td>
                            <td class="px-2 py-2 font-medium">Full Name</td>
                            <td class="px-2 py-2 font-medium">Contact</td>
                            <td class="px-2 py-2 font-medium">Email address</td>
                            <td class="px-2 py-2 font-medium">Username</td>
                            <td class="px-2 py-2 font-medium">Role</td>
                            <td class="px-2 py-2 font-medium">Actions</td>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr v-if="loading">
                            <td class="px-4 py-12 text-center text-gray-400 text-xs" colspan="6">
                                Loading users...
                            </td>
                        </tr>
                        <tr v-else-if="systemUsers.length === 0">
                            <td class="px-4 py-12 text-center text-gray-400 text-xs" colspan="7">
                                No system users found....
                            </td>
                        </tr>
                        <tr v-for="(u, index) in systemUsers" :key="u.id" class="text-xs">
                            <td class="px-4 py-3 font-semibold">{{ index + 1 }}</td>
                            <td class="px-4 py-3 font-semibold">{{ u.name }}</td>
                            <td class="px-4 py-3 font-semibold">{{ u.contact}}</td>
                            <td class="px-4 py-3 font-semibold">{{ u.email}}</td>
                            <td class="px-4 py-3 font-semibold">{{ u.username }}</td>
                            <td class="px-4 py-3 font-semibold">{{ u.role }}</td>
                            <td class="px-4 py-3 font-semibold">
                                <div class="flex items-center">
                                    <button type="button"
                                        @click=""
                                        class="rounded-sm p-3 bg-green-500 text-white text-xs font-medium ">
                                        <Lock class="w-4 h-4"/>
                                    </button>
                                    <button type="button"
                                        @click="editUser(u)"
                                        class="rounded-sm p-3 bg-blue-500 text-white text-xs font-medium">
                                        <SquarePen class="w-4 h-4"/>
                                    </button>
                                    <button type="button"
                                        @click="confirmDelete(u)"
                                        class="rounded-sm p-3 bg-red-500 text-white text-xs font-medium">
                                        <Trash2 class="w-4 h-4"/>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</template>