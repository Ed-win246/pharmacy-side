<script setup>
import { CircleCheck, Plus, SquarePen, Trash2, X , Search} from 'lucide-vue-next';
import { computed, onMounted, reactive, ref,watch } from 'vue'
import api from '@/lib/api';
import toast from '@tsirosgeorge/toastnotification';


const categoryExpenses = ref([])
const saving = ref(false)
const loading = ref(false)
const deleting = ref(false)
const loggedUser = ref(null)

const showDeleteModal = ref(false)
const isEditingForm = ref(false)
const showModal = ref(false)
const expenseToDelete = ref(null)
const editingId = ref(null)
const searchQuery = ref('')



const form = reactive({
    category_name: ''
})

onMounted(fetchCategoryExpenses)

async function fetchCategoryExpenses() {
    loading.value = true
    try {
        const { data } = await api.get('/expense-category')
        const rows = Array.isArray(data)
            ? data
            : Array.isArray(data?.data)
                ? data.data
                : Array.isArray(data?.categories)
                    ? data.categories
                    : []
        categoryExpenses.value = rows
    } catch (error) {
        console.error('Failed to fetch expense categories', error)
        toast.error(error.response?.data?.message || 'Failed to load expense categories')
    } finally {
        loading.value = false
    }
}

function resetForm(){
    form.category_name = ''
}
 function addCategory(){
    resetForm()
    showModal.value = true
    isEditingForm.value = null
    editingId.value = null
 }

function editCategory(category){
    form.category_name = category.category_name ?? category.name ?? '';

    isEditingForm.value = true;
    editingId.value = category.id;
    showModal.value = true;
}
function closeModal(){
    showModal.value = false;
     resetForm();
}
async function saveCategory(){
    const categoryName = form.category_name.trim();
    if (!categoryName) {
        toast.error('Enter an expense category name');
        return;
    }

    const payLoad={
        category_name: categoryName,
    }
    saving.value = true;
    try{
        if(isEditingForm.value){//editing mode
            const {data} = await api.put(`/expense-category/${editingId.value}`,payLoad);//sends edited form data to the api
            const index = categoryExpenses.value.findIndex(u=>String(u.id) ===  String(editingId.value));//find the user's position in the local systemusers array
            const updatedCategory = data?.category ?? data?.data?.category ?? data?.data ?? data
            if(index !== -1){//checks if user is found
                categoryExpenses.value[index] = {//replaces the usr in the list with a merged object
                    ...categoryExpenses.value[index],
                    ...payLoad,
                    ...(updatedCategory ?? {}),
                };
            } 
            toast.success('Expense category info updated successfully');
        }else{
            const {data} = await api.post('/expense-category',payLoad);
            const createdCategory = data?.category ?? data?.data?.category ?? data?.data ?? data
            categoryExpenses.value.unshift(createdCategory)
            toast.success('Expense Category registered successfully');
        }
        closeModal();
    }catch(error){
        console.error('Failed to save new expense category',error);
        toast.error(error.response?.data?.message || 'Failed to save expense category');
    }finally{
        saving.value = false
    }
}

//function to delete the category
function confirmDelete(cat){
    expenseToDelete.value = cat
    showDeleteModal.value = true
}
function cancelDelete(){
    expenseToDelete.value = null;
    showDeleteModal.value = false;
}

async function deleteCategory(){
    if(!expenseToDelete.value) return;

    deleting.value = true;
    try{
        const id = expenseToDelete.value.id;
        await api.delete(`/expense-category/${id}`)
        categoryExpenses.value = categoryExpenses.value.filter((c)=>String(c.id) !== String(id))
        toast.success('Expense category deleted successfully')
        cancelDelete()
    }catch(error){
        console.error('Failed to delete Expense Category',error);
        toast.error(error.response?.data?.message || 'Failed to delete expense category');
    }finally{
        deleting.value = false;
    }
}
//logged in user in the app
try {
  loggedUser.value = JSON.parse(localStorage.getItem('user') || 'null')
} catch {
  loggedUser.value = null
}
function getAddedBy(category) {
  return (
    category.addedByName ||
    category.createdBy?.name ||
    loggedUser.value?.name ||
    'Not available'
  )
}
const filteredCategoryExpenses = computed(() => {
    const query = searchQuery.value.trim().toLowerCase()
    if (!query) return categoryExpenses.value

    return categoryExpenses.value.filter((category) =>
        String(category.category_name ?? category.name ?? '').toLowerCase().includes(query)
    )
})
//pagination
const currentPage = ref(1)
const pageSize = ref(10)
const pagesizeOptions = [10,25,50,100,150,200]

//pagination works on the filtered expense categories
const totalPages = computed(()=>Math.ceil(filteredCategoryExpenses.value.length / pageSize.value) || 1);

const paginatedCategories = computed(()=>{
    const start = (currentPage.value - 1) * pageSize.value
    return filteredCategoryExpenses.value.slice(start, start + pageSize.value)
})
//visible pages
const visiblePages = computed(()=>
    Array.from({length: totalPages.value },(_,i)=>i+1)
)
//go back to the 
watch([pageSize,searchQuery,()=>categoryExpenses.value.length],()=>{
    currentPage.value = 1;
})
function goTo(page){
    if(page < 1 || page > totalPages.value) return
    currentPage.value = page
}
</script>
<template>
    <div class="min-h-screen w-full">
        <div class="h-full  max-auto  pb-5 p-2">
            <div class="flex items-center justify-between px-2 py-1">
                <div>
                    <h2 class="font-medium uppercase flex items-center gap-2">Category Expenses</h2>
                </div>
                <div class="font-medium text-sm">
                    <router-link to="/dashboard" class="cursor-pointer">Dashboard</router-link>
                    <span class="text-gray-400">/ Expense Category</span>
                </div>
            </div>

            <!--table -->
            <div class="bg-white shadow-sm mt-4">
                <div class="flex flex-wrap items-center justify-between gap-4 p-4 pb-2">
                    <div class="flex items-center text-sm text-gray-700 gap-2">
                        <span >Show</span>
                        <select v-model="pageSize" class="w-auto rounded-sm px-2 py-1 text-xs border border-gray-200 cursor-pointer">
                            <option v-for="size in pagesizeOptions" :key="size" :value="size">
                                {{ size }}
                            </option>
                        </select>
                    </div>
                    <div class="flex items-center justify-end gap-4 p-4 pb-2">
                        
                    <label class="flex items-center gap-2 whitespace-nowrap text-xs font-medium text-gray-700"><span>Search:</span>
                        <span class="relative block w-52 flex items-center">
                            <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input type="text"
                            v-model="searchQuery"
                            placeholder="Search category..."
                            class="rounded-sm pl-9 pr-5 text-xs py-2 border border-gray-200">
                            <button
                            v-if="searchQuery"
                            @click="searchQuery = ''"
                            type="button"
                            aria-label="Clear search"
                            class="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                            >
                            <X class="h-4 w-4" />
                            </button>
                        </span>
                    </label>
                    <button
                        type="button"
                        @click="addCategory"
                        class="flex shrink-0 items-center justify-center gap-2 rounded-sm bg-green-600 px-4 py-2 text-xs text-white transition hover:bg-green-700 cursor-pointer">
                        <Plus class="w-4 h-4"/>
                        New Expense Category
                    </button>
                    </div>
                </div>
                <table class="w-full text-xs text-left text-gray-600 mt-2">
                    <thead class="border-b border-gray-100 text-xs tracking-wide text-gray-700">
                        <tr>
                            <th class="px-4 py-3 font-medium">#</th>
                            <th class="px-4 py-3 font-medium">Name</th>
                            <th class="px-4 py-3 font-medium">Added by</th>
                            <th class="px-4 py-3 font-medium">Added on</th>
                            <th class="px-4 py-3 font-medium">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr v-if="loading">
                            <td class="px-4 py-12 text-center" colspan="5">
                                 Loading expense categories....
                            </td>
                        </tr>
                        <tr v-else-if="filteredCategoryExpenses.length === 0">
                            <td class="px-4 py-12 text-center text-gray-500 text-xs" colspan="5">
                                {{ searchQuery ? 'No expense categories match your search.' : 'No expense categories added yet.' }}
                            </td>
                        </tr>
                        <tr v-for="(cat, index) in paginatedCategories" :key="cat.id">
                            <td class="px-4 py-3 font-medium">{{ (currentPage - 1) * pageSize + index + 1 }}</td>
                            <td class="px-4 py-3 font-medium">{{ cat.category_name ?? cat.name }}</td>
                            <td class="px-4 py-3 font-medium">{{ getAddedBy(cat) }}</td>
                            <td class="px-4 py-3 font-medium">{{ cat.addedon ?? cat.created_at?.slice(0, 10) ?? '—' }}</td>
                            <td class="px-4 py-3 ">
                                <div class="flex items-center">
                                    <button type="button"
                                        @click="editCategory(cat)"
                                        class=" px-2 py-2 bg-blue-500 text-xs cursor-pointer text-white font-medium rounded-l hover:bg-blue-100 hover:text-blue-700">
                                        <SquarePen class="w-3 h-3"/>
                                    </button>
                                     <button type="button"
                                        @click="confirmDelete(cat)"
                                        class="px-2 py-2 bg-red-500 text-xs text-white cursor-pointer font-medium rounded-r hover:bg-red-100 hover:text-red-700">
                                        <Trash2 class="w-3 h-3"/>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <!--pagination-->
                <div class="flex items-center justify-end px-2 py-3 text-gray-600 text-xs">
                    <div class="flex items-center gap-2">
                        <span>Pages {{ currentPage }} of {{ totalPages }}</span>
                        <button v-for="page in visiblePages"
                        :key="page"
                        @click="goTo(page)"
                        :class="[
                            'min-w-[28px] rounded-full w-7 h-7 text-xs cursor-pointer',
                            page === currentPage
                            ? 'border-green-600 bg-green-600 text-white'
                            :'border border-gray-300 hover:bg-gray-100',
                        ]">{{ page }}
                        </button>
                    </div>
                </div>
            </div>
            <!--new category modal-->
            <div v-if="showModal" class="fixed inset-0 bg-black/50 backdrop-md p-4 flex items-center justify-center z-50 top-0">
                <div class="w-full max-w-2xl bg-white rounded-sm p-5 space-y-4 overflow-y-4 max-h-[80vh]">
                    <div class="flex items-center justify-between p-4 border-b border-gray-200">
                        <h2 class="text-xl text-gray-600 font-medium">
                            {{ isEditingForm ? 'Edit Expense Category': 'New Expense Category' }}
                        </h2>
                        <button type="button" 
                        @click="closeModal"
                        class="text-gray-500 cursor-pointer"><X class="w-6 h-6"/></button>
                    </div>
                    <form @submit.prevent="saveCategory" >
                        <div class="grid grid-cols-1 p-4">
                            <div>
                                <label for="category" class="block text-xs font-medium text-gray-700 mb-1">Category Name</label>
                                <input id="category" v-model.trim="form.category_name" type="text" class="rounded-sm border border-gray-200 px-4 py-2 text-xs w-full" required>
                            </div>
                        </div>
                        <div class="flex items-center justify-end border-t border-gray-200 p-4 gap-2">
                            <button type="button"
                                @click="closeModal"
                                class="shadow-sm px-4 py-2 text-xs text-white bg-red-600 rounded-sm cursor-pointer">
                                Cancel
                            </button>
                            <button type="submit"
                                :disabled="saving"
                                class="shadow-sm px-4 py-2 text-xs text-white bg-green-600 rounded-sm cursor-pointer flex items-center justify-center gap-2 ">
                               <CircleCheck class="w-4 h-4"/> {{ saving ?'Saving...' :(isEditingForm ? 'Submit':'Yes') }}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
            <!--delete modal-->
            <div v-if="showDeleteModal" class="fixed inset-0 z-50 top-0 backdrop-md bg-black/50 p-4 flex items-center justify-center">
                <div class="w-full max-w-2xl bg-white rounded-sm p-5 space-y-4 overflow-y-4 max-h-[80vh]">
                    <div class="flex items-center justify-between border-b border-gray-300">
                        <h2 class="text-lg font-medium text-gray-600">Delete Expense Category</h2>
                        <button type="button" 
                            @click="cancelDelete"
                            class="rounded-sm px-4 py-2 text-xl text-gray-500 cursor-pointer">
                            <X class="w-6 h-6"/>
                        </button>
                    </div>
                    <p class="mt-2 text-gray-500 font-medium text-sm gap-2">
                        Are you sure you want to delete this expense category
                        <span class="font-semibold text-gray-700 text-xl">
                            : {{ expenseToDelete?.category_name }}
                        </span>
                        <span class="font-semibold text-gray-700 text-xl">
                            ?.
                        </span>
                        This action cannot be undone.
                    </p>
                    <div class="flex items-center justify-end gap-2 border-t border-gray-200 p-4">
                        <button
                            type="button"
                            @click="cancelDelete"
                            :disabled="deleting"
                            class="rounded-sm px-4 py-2 text-xs text-white border border-gray-300 cursor-pointer disabled:opacity-50 bg-green-500 ">
                            Cancel
                        </button>
                        <button
                            type="button"
                            @click="deleteCategory"
                            :disabled="deleting"
                            class="rounded-sm px-4 py-2 gap-2 flex text-xs text-white bg-red-600 cursor-pointer disabled:opacity-50">
                            <CircleCheck class="w-4 h-4"/>{{ deleting ? 'Deleting...' : 'Delete' }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>


