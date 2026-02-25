import { functionName, projectId, publicAnonKey } from '../../utils/supabase/info';
import type { BrainSheet } from './types';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/${functionName}`;

// Check if the server is available
export async function checkServerHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`, {
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    return response.ok;
  } catch (error) {
    console.error('Server health check failed:', error);
    return false;
  }
}

export async function fetchSheets(): Promise<BrainSheet[]> {
  try {
    console.log('Fetching sheets...');
    
    const response = await fetch(`${API_BASE}/sheets`, {
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    
    console.log('Fetch sheets response status:', response.status);
    
    if (!response.ok) {
      const error = await response.json();
      console.error('Error fetching sheets:', error);
      throw new Error(error.error || 'Failed to fetch sheets');
    }
    const data = await response.json();
    // Filter out any undefined or null values
    return (data.sheets || []).filter((sheet: any) => sheet && sheet.id);
  } catch (error) {
    console.error('Error in fetchSheets:', error);
    return [];
  }
}

export async function fetchSheet(id: string): Promise<BrainSheet | null> {
  try {
    const response = await fetch(`${API_BASE}/sheets/${id}`, {
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    if (!response.ok) {
      if (response.status === 404) return null;
      const error = await response.json();
      console.error('Error fetching sheet:', error);
      throw new Error(error.error || 'Failed to fetch sheet');
    }
    const data = await response.json();
    return data.sheet;
  } catch (error) {
    console.error('Error in fetchSheet:', error);
    return null;
  }
}

export async function saveSheet(sheet: BrainSheet): Promise<void> {
  try {
    console.log('Attempting to save sheet to:', `${API_BASE}/sheets`);
    const response = await fetch(`${API_BASE}/sheets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify(sheet),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error response status:', response.status);
      console.error('Error response body:', errorText);
      
      try {
        const error = JSON.parse(errorText);
        throw new Error(error.error || 'Failed to save sheet');
      } catch (parseError) {
        throw new Error(`Failed to save sheet: ${response.status} - ${errorText}`);
      }
    }
    
    console.log('Sheet saved successfully');
  } catch (error) {
    console.error('Error in saveSheet:', error);
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      console.error('Network error - check if Supabase Edge Function is deployed');
      console.error('URL:', `${API_BASE}/sheets`);
      console.error('Make sure the edge function "server" is deployed in your Supabase project');
    }
    throw error;
  }
}

export async function deleteSheet(id: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/sheets/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    if (!response.ok) {
      const error = await response.json();
      console.error('Error deleting sheet:', error);
      throw new Error(error.error || 'Failed to delete sheet');
    }
  } catch (error) {
    console.error('Error in deleteSheet:', error);
    throw error;
  }
}

// Save an image
export async function saveImage(imageId: string, imageData: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/images`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify({ imageId, imageData }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error('Error saving image:', error);
      throw new Error(error.error || 'Failed to save image');
    }
  } catch (error) {
    console.error('Error in saveImage:', error);
    throw error;
  }
}

// Get an image
export async function fetchImage(imageId: string): Promise<string | null> {
  try {
    const response = await fetch(`${API_BASE}/images/${imageId}`, {
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    
    if (!response.ok) {
      if (response.status === 404) return null;
      const error = await response.json();
      console.error('Error fetching image:', error);
      throw new Error(error.error || 'Failed to fetch image');
    }
    
    const data = await response.json();
    return data.imageData;
  } catch (error) {
    console.error('Error in fetchImage:', error);
    return null;
  }
}

// Delete an image
export async function deleteImage(imageId: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/images/${imageId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error('Error deleting image:', error);
      throw new Error(error.error || 'Failed to delete image');
    }
  } catch (error) {
    console.error('Error in deleteImage:', error);
    throw error;
  }
}
