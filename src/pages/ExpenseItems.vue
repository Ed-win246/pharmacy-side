<script setup>
import {ref,reactive,onMounted,computed,watch} from 'vue'
import { CircleCheck, Plus, Search,SquarePen,X , Trash2} from 'lucide-vue-next';
import api from '@/lib/api';
import toast from '@tsirosgeorge/toastnotification';

const Items = ref([])
const CategoryExpenses = ref([])
const loading = ref(false)
const saving = ref(false)
const deleting = ref(false)
const loggedUser = ref(null)

const showModal = ref(false)
const itemToDelete = ref(null)
const isEditingForm = ref(false)
const editingId = ref(null)
const showDeleteModal = ref(false)
const searchQuery = ref('')

//pagination state
const currentPage = ref(1)
const pageSize = ref(10)
const pageSizeOptions = [10,25,50,100,150,200,250]

onMounted(()=>{
    Promise.all([
        fetchCategoryExpenses(),
        fetchItems(),
    ])
})
const form = reactive({
    item_name: '',
    category_name:'',
})

function resetForm(){
 form.item_name = ''
 form.category_name = ''
}

function addItem(){
    resetForm();
    showModal.value = true
    isEditingForm.value = null
    editingId.value = null
}
function closeModal(){
    resetForm()
    showModal.value = false
}
//fetch category expenses
async function fetchCategoryExpenses(){
    try{
        const {data} = await api.get('/expense-category');
        const categories = Array.isArray(data)
            ? data
            : Array.isArray(data?.data)
                ? data.data
                : Array.isArray(data?.categories)
                    ? data.categories
                    : null
        if (!categories) throw new Error('Unexpected expense category response')
        CategoryExpenses.value = categories;
    }catch(error){
        console.error('failed to fetch Expense Categories',error);
        toast.error('Failed to fetch Expense categories');
    }
}

async function fetchItems(){
    if(Items.value.length) loading.value = true

    try{
        const {data} = await api.get('expense-items');
        Items.value = data;
    }catch(error){
        console.error('Failed to fetch Expense Items',error);
        toast.error('Failed to fetch Expense Items.Try again Later!');
    }finally{
        loading.value = false
    }
}
//delete logic
function confirmDelete(it){
    itemToDelete.value = it
    showDeleteModal.value = true
}
function cancelDelete(){
    itemToDelete.value = null
    showDeleteModal.value = false
}
function editItem(item){
    form.item_name = item.name ?? item.item_name ?? '';
    form.category_name = item.category_name ?? item.category ?? '';

    isEditingForm.value = true;
    showModal.value = true;
    editingId.value = item.id;
}
//save the expense item
async function saveItem(){
    const itemName = form.item_name.trim();
    if(!itemName || !form.category_name){
        toast.error('Enter an Expense Item and its category to proceed');
        return;
    }
    const payLoad ={
        item_name: itemName,
        category_name: form.category_name,
    }
        
    saving.value = true
    try{
        if(isEditingForm.value){
            const {data} = await api.put(`/expense-items/${editingId.value}`,payLoad);//send edited data to the api
            const index = Items.value.findIndex(I=>String(I.id) === String(editingId.value))//finds the position of the item in the list
            const updatedItem = data?.item ??data?.data?.item ?? data?.data?? data
            if(index !== -1){
                Items.value[index] = {
                    ...Items.value[index],
                    ...payLoad,
                    ...(updatedItem ?? {}),
                };
            }
            toast.success('Expense Item Info updated successfully');
        }else{
            const {data} = await api.post('/expense-items',payLoad);
            const createdItem = data?.item ?? data?.data?.item ?? data?.data ?? data
            Items.value.unshift(createdItem);
            toast.success('Expense Item saved successfully');
        }
        closeModal();
    }catch(error){
        console.error('Failed to save Expense Item',error);
        toast.error('Failed to save Expense Item. Try again later.');
    }finally{
        saving.value = false;
    }
}
//logged in user in the app
try {
  loggedUser.value = JSON.parse(localStorage.getItem('user') || 'null')
} catch {
  loggedUser.value = null
}
function getAddedBy(item) {
  return (
    item.addedByName ||
    item.createdBy?.name ||
    loggedUser.value?.name ||
    'Not available'
  )
}
const filteredItems = computed(()=>{
    const query = searchQuery.value.trim().toLocaleLowerCase()
    if(!query) return Items.value

    return Items.value.filter((item) =>
        [item.item_name, item.category_name]
            .some((value) => String(value ?? '').toLocaleLowerCase().includes(query))
    )
})
//pagination logic 
const totalPages = computed(()=>Math.ceil(filteredItems.value.length / pageSize.value) || 1)

const paginatedItems = computed(()=>{
    const start = (currentPage.value - 1) * pageSize.value
    return filteredItems.value.slice(start, start + pageSize.value)//filtered items based on the current page and size
})

//visible page numbers for pagination
const visiblePageNumbers = computed(()=>
    Array.from({length:totalPages.value},(_,i)=>i+1)
)

//go back to the previous page
watch([pageSize, searchQuery,()=>filteredItems.value.length],()=>{
    currentPage.value = 1
})

function goToPage(page){
    if(page >= 1 && page <= totalPages.value){
        currentPage.value = page;
    }
}
async function deleteItem(id) {
  if (!id || deleting.value) return;

  deleting.value = true;

  try {
    await api.delete(`/expense-items/${id}`);

    // Remove the deleted item from the table immediately.
    Items.value = Items.value.filter(
      item => String(item.id) !== String(id)
    );

    toast.success('Expense item deleted successfully');
    cancelDelete();
  } catch (error) {
    console.error('Failed to delete expense item', error);
    toast.error(
      error.response?.data?.message || 'Failed to delete expense item'
    );
  } finally {
    deleting.value = false;
  }
}
</script>
<template>
    <div class="min-h-screen w-full">
        <div class="h-full  max-auto pb-5 p-2">
            <div class="flex items-center justify-between px-2 py-1">
                <div>
                    <h2 class="font-medium uppercase flex items-center gap-2">Expense Items</h2>
                </div>
                <div class="font-medium text-sm">
                    <router-link to="/dashboard" class="cursor-pointer">Dashboard</router-link>
                    <span class="text-gray-400">/ Expense Items</span>
                </div>
            </div>
            <div class="bg-white shadow-sm mt-4">
                <div class="flex items-center justify-between gap-4 p-4 pb-2">
                    <div class="flex items-center text-sm text-gray-700 gap-2 ">
                        <span>Show</span>
                        <select v-model.number="pageSize" 
                            class="border border-gray-300 rounded-sm px-2 py-1 text-xs cursor-pointer">
                            <option v-for="size in pageSizeOptions" :key="size" :value="size">
                                {{ size }}
                            </option>
                        </select>
                    </div>
                    <div class="flex items-center justify-end p-4 pb-2 gap-2">
                        <div class="flex items-center gap-2">
                            <label for="" class="flex items-center gap-2 whitespace-nowrap text-xs font-medium text-gray-700">
                                Search: 
                            </label>
                            <span class="relative w-52 flex items-center ">
                                <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"/>
                                <input type="text"
                                    v-model="searchQuery"
                                    placeholder = "search item or category"
                                    class="pl-9 pr-3 py-2 border border-gray-300 rounded-sm text-xs ">
                                 <button type="button"
                                    v-if="searchQuery"
                                    @click="searchQuery = ''" 
                                    aria-label="Clear search"
                                    class="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer">
                                    <X class="w-4 h-4"/>
                                </button>
                            </span> 
                        </div>
                        <button type="button"
                            @click="addItem" 
                            class="rounded-sm px-4 py-2 border bg-green-500 text-xs shrink-0 text-white transition hove:bg-green-700 cursor-pointer flex gap-4 ">
                            <Plus class="w-4 h-4 shribk-0"/>
                            New Expense Item
                        </button>
                    </div>
                </div>
                <table class="w-full text-left text-xs text-gray-500 mt-4 bg-gray-100">
                    <thead class="border-b border-gray-200 tracking-wide text-xs text-gray-600">
                        <tr>
                            <th class="px-4 py-3 font-medium ">#</th>
                            <th class="px-4 py-3 font-medium">Expense Category</th>
                            <th class="px-4 py-3 font-medium">Expense Item</th>
                            <th class="px-4 py-3 font-medium">Added By</th>
                            <th class="px-4 py-3 font-medium">Added on</th>
                            <th class="px-4 py-3 font-medium">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr v-if="loading">
                            <td class="px-4 py-12 font-medium text-xs text-center" colspan="5">
                                Loading items....
                            </td>
                        </tr>
                        <tr v-else-if="!filteredItems.length">
                            <td class="px-4 py-12 font-medium text-xs text-center" colspan="5">
                                {{ searchQuery ? 'No items match your search':'No expense items found' }}
                            </td>
                        </tr>
                        <tr v-for="(it,index) in paginatedItems" :key="it.id">
                            <td class="px-4 py-3 font-medium">{{ (currentPage - 1) * pageSize + index + 1 }}</td>
                            <td class="px-4 py-3 font-medium">{{ it.category_name }}</td>
                            <td class="px-4 py-3 font-medium">{{ it.name ?? it.item_name }}</td>
                            <td class="px-4 py-3 font-medium">{{ getAddedBy(it) }}</td>
                            <td class="px-4 py-3 font-medium">{{ it.addedon ?? it.created_at?.slice(0,10) ?? '-'  }}</td>
                            <td class="px-4 py-3">
                                <div class="flex items-center">
                                    <button type="button"
                                        @click="editItem(it)"
                                        class="px-2 py-2 bg-blue-500 text-xs cursor-pointer text-white font-medium rounded-l hover:bg-blue-100 hover:text-blue-700">
                                        <SquarePen class="w-4 h-4"/>
                                    </button>
                                    <button type="button"
                                        @click="confirmDelete(it)"
                                        class="px-2 py-2 bg-red-500 text-xs text-white cursor-pointer font-medium rounded-r hover:bg-red-100 hover:text-red-700">
                                        <Trash2 class="w-4 h-4"/>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                    <div class="flex items-center justify-end px-2 py-3 text-gray-600 text-xs">
                        <div class="flex items-center gap-2">
                            <span>Page {{ currentPage }} of {{ totalPages }}</span>
                            <button v-for="page in visiblePageNumbers"
                            :key="page"
                            @click="goToPage(page)"
                            :class="[
                                'min-w-[30px] rounded-full h-7 w-7 cursor-pointer text-xs',
                                page === currentPage ? 'bg-green-500 text-white ':'bg-gray-200 text-gray-700 border border-gray-200 hover:bg-gray-300'
                            ]">{{ page }}
                            </button>
                        </div>
                    </div>
                </div>

                <!--edit and register modal-->
                <div v-if="showModal" class="fixed inset-0 bg-black/50 backdrop-md z-50 top-0 p-4 flex items-center justify-center ">
                    <div class="bg-white max-w-3xl w-full rounded-sm max-h-[80vh] p-5 space-y-4 overflow-y-auto">
                        <div class="flex items-center justify-between border-b border-gray-200 p-4 ">
                            <h2 class="text-xl text-gray-600 font-medium">
                                {{ isEditingForm ? 'Edit Expense Item':'New Expense Item' }}
                            </h2>
                            <button type="button"
                                @click="closeModal"
                                class="text-gray-500 cursor-pointer">
                                <X class="w-6 h-6"/>
                            </button>
                        </div>
                        <form @submit.prevent="saveItem">
                            <div class="grid grid-cols-2 gap-4 ">
                                <div>
                                    <label for="category" class="block text-gray-600 text-sm mb-1 font-medium">Expense Category</label>
                                    <select name="category" id="category" v-model="form.category_name" required class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                                        <option value="">Select Option</option>
                                        <option v-for="categoryOption in CategoryExpenses" :key="categoryOption.id" :value="categoryOption.category_name">
                                            {{ categoryOption.category_name }}
                                        </option>
                                    </select>
                                </div>
                                <div>
                                    <label for="item" class="block text-gray-600 text-sm mb-1 font-medium">Expense Item</label>
                                    <input type="text" id="item" v-model="form.item_name" class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder:text-xs" placeholder="--- item need ---" required>
                                </div>
                            </div>
                            <div class="border-t border-gray-200 p-4  flex items-center justify-end gap-2 mt-4 ">
                                <button type="button"
                                    @click="closeModal"
                                    class="rounded-sm border border-gray-200 bg-green-500 px-4 py-2 font-medium text-white text-xs cursor-pointer">
                                    Cancel
                                </button>
                                <button type="submit"
                                    :disabled="saving"
                                    class="shadow-sm px-4 py-2 text-xs text-white bg-red-600 rounded-sm cursor-pointer flex items-center justify-center gap-2 border border-gray-200 ">
                                    <CircleCheck class="w-4 h-4 "/>  {{ saving ? 'Saving...':(isEditingForm? 'Yes':'Submit') }}  
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <!--delete modal-->
                <div v-if="showDeleteModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-md">
                    <div class="w-full max-w-2xl space-y-4 max-h-[80vh] bg-white overflow-y-auto p-5 rounded-sm">
                        <div class=" flex items-center justify-between border-b border-slate-200 p-4">
                            <h2 class="text-xl text-gray-700 font-medium">Delete Expense Item</h2>
                            <button type="button"
                                @click="cancelDelete" 
                                class="text-gray-500 hover:text-gray-700 cursor-pointer">
                                <X class="w-6 h-6" />
                            </button>
                        </div>
                        <div class="p-4">
                            <h3 class="text-gray-500 text-sm font-medium mb-2">Are you sure you want to delete this Expense Item? 
                                <span class="text-xl text-gray-700">
                                     {{ itemToDelete?.item_name }}
                                </span>
                            </h3>
                            <p class="text-gray-500 text-sm mb-4">This action cannot be undone. Please confirm if you want to proceed with deleting this item.</p>
                            <div class="flex items-center justify-end gap-2">           
                                <button type="button"
                                    @click="cancelDelete"
                                    class="px-4 py-2 text-xs border border-gray-300 rounded-sm cursor-pointer shadow-sm hover:bg-gray-100">
                                    Cancel
                                </button>
                                <button type="button"
                                    @click="deleteItem(itemToDelete.id)"
                                    :disabled="deleting"
                                    class="px-4 py-2 text-xs bg-red-500 text-white rounded-sm cursor-pointer shadow-sm hover:bg-red-700 flex items-center justify-center gap-2">
                                    <CircleCheck class="w-4 h-4"/> 
                                    {{ deleting ? 'Deleting...':'Yes, Delete' }}
                                </button> 
                            </div>  
                        </div>
                    </div>
                </div>
        </div>
    </div>
</template>
