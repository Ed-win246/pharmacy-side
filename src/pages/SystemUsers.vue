<script setup>
import { onMounted, reactive,ref } from 'vue';
import { CircleCheck, Lock, Plus, SquarePen, Trash2,X } from 'lucide-vue-next';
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
                            <td class="px-4 py-12 text-center text-gray-400 text-xs" colspan="7">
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
            <!--edit and register-->
            <div v-if="showModal" class="fixed inset-0 bg-black/50 backdrop-md z-50 p-4 top-0 flex items-center justify-center">
                <div class="bg-white rounded-sm p-5 w-full max-w-2xl overflow-y-4 space-y-4 p-5 max-h-[80vh]">
                    <div class="flex items-center justify-between p-4 border-b border-gray-200">
                        <h2 class="font-medium text-xs text-gray-700 sm:text-xl">
                            {{ isEditingForm ? 'Edit SystemUser':' New system User' }}
                        </h2>
                        <button @click="closeModal" class="text-gray-400 cursor-pointer">
                            <X class="w-5 h-5"/>
                        </button>
                    </div>
                    <form @submit.prevent="saveUser" space-y-4 sm:p-6>
                        <div class="grid grid-cols-1 sm:grid-cols-2 p-4 gap-2">
                            <div>
                                <label class="block text-xs font-medium mb-1 text-gray-600">Full Name</label>
                                <input type="text" v-model="form.name" class="rounded-sm w-full border border-gray-200 px-4 py-2 text-xs placeholder:text-xs" placeholder="john doe" required>
                            </div>
                              <div>
                                <label class="block text-xs font-medium mb-1 text-gray-600">Contact</label>
                                <input type="tel" v-model="form.contact" class="rounded-sm w-full border border-gray-200 px-4 py-2 text-xs placeholder:text-xs" placeholder="123--456--789" required>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 p-2">
                           <div>
                                <label class="block text-xs font-medium mb-1 text-gray-600">Email address</label>
                                <input type="email" v-model="form.email" class="rounded-sm w-full border border-gray-200 px-4 py-2 text-xs placeholder:text-xs" placeholder="john@gmail.com" required>
                            </div>
                             <div>
                                <label class="block text-xs font-medium mb-1 text-gray-600">User Name</label>
                                <input type="text" v-model="form.username" class="rounded-sm w-full border border-gray-200 px-4 py-2 text-xs placeholder:text-xs" placeholder="john" required>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 p-2">
                             <div>
                                <label class="block text-xs font-medium mb-1 text-gray-600">Password</label>
                                <input type="text" v-model="form.password" class="rounded-sm w-full border border-gray-200 px-4 py-2 text-xs placeholder:text-xs" placeholder="123****" required>
                            </div>
                             <div>
                                <label class="block text-xs font-medium mb-1 text-gray-600">User Role</label>
                                <input type="text" v-model="form.role" class="rounded-sm w-full border border-gray-200 px-4 py-2 text-xs placeholder:text-xs" placeholder="pharmacist" required>
                            </div>
                        </div>
                        <div class="border-t boder-gray-200 p-4 flex items-center justify-end gap-2">
                            <button type="button"
                            @click="closeModal"
                            class="px-4 py-2 rounded-sm border border-gray-200 bg-gray-600 cursor-pointer text-white text-sm shadow-sm font-semibold">
                                Cancel
                            </button>
                            <button type="submit" :disabled="saving"
                            class="px-4 py-2 rounded-sm border border-gray-200 bg-red-600 cursor-pointer text-white text-sm shadow-sm  font-semibold flex gap-2 items-center justify-center">
                            <CircleCheck class="w-4 h-4"/>{{ saving ? 'Saving....':(isEditingForm? 'Submit':'Yes') }}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    </div>
</template>