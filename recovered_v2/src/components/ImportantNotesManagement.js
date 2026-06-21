import React, { useState, useEffect } from 'react';
import { getImportantNotes, updateImportantNote, createImportantNote } from '../services/apiService'; // Import createImportantNote
import { useTranslation } from 'react-i18next';
import { useToast } from '../contexts/ToastContext';

// Define the expected note names
const EXPECTED_NOTE_NAMES = [
    'payment_receipt',
    'print_invoice',
    'photo_booking_receipt',
    'photo_invoice',
];

const ImportantNotesManagement = () => {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const fetchNotes = async () => {
            try {
                setLoading(true);
                const data = await getImportantNotes();
                const fetchedNotes = data.results;

                // Reconcile fetched notes with expected notes
                const reconciledNotes = EXPECTED_NOTE_NAMES.map(expectedName => {
                    const existingNote = fetchedNotes.find(note => note.name === expectedName);
                    if (existingNote) {
                        return existingNote;
                    } else {
                        // Create a placeholder for missing notes
                        return { id: null, name: expectedName, content: '' };
                    }
                });
                setNotes(reconciledNotes);
                setError(null);
            } catch (err) {
                setError(err.message);
                showToast(t('error_fetching_notes'), 'error');
            } finally {
                setLoading(false);
            }
        };
        fetchNotes();
    }, [t, showToast]);

    const handleChange = (targetIdentifier, value) => {
        setNotes(notes.map(note => {
            // Use note.id if available, otherwise use note.name for identification
            const currentNoteIdentifier = note.id === null ? note.name : note.id;
            return currentNoteIdentifier === targetIdentifier ? { ...note, content: value } : note;
        }));
    };

    const handleSave = async () => {
        console.log('handleSave initiated');
        setSaving(true);
        setError(null);
        try {
            const savePromises = notes.map(async (note) => {
                console.log(`Processing note: ${note.name}, ID: ${note.id}`);
                if (note.id === null) {
                    // This is a new note, try to create it
                    try {
                        console.log(`Attempting to create note: ${note.name}`);
                        await createImportantNote({ name: note.name, content: note.content });
                        console.log(`Successfully created note: ${note.name}`);
                    } catch (err) {
                        console.log(`Error creating note ${note.name}:`, err);
                        // If creation fails, check if it's a unique constraint violation (name already exists)
                        if (err.message && err.message.includes('unique') && err.message.includes('name')) {
                            console.log(`Unique constraint violation for ${note.name}, attempting to update.`);
                            // If it exists, fetch it and then update it
                            const existingNotes = await getImportantNotes({ name: note.name });
                            if (existingNotes.results && existingNotes.results.length > 0) {
                                const existingNote = existingNotes.results[0];
                                console.log(`Found existing note ${existingNote.name}, ID: ${existingNote.id}. Attempting update.`);
                                await updateImportantNote(existingNote.id, { name: note.name, content: note.content });
                                console.log(`Successfully updated existing note: ${note.name}`);
                            } else {
                                // If not found after all, re-throw the original error
                                console.error(`Failed to find existing note ${note.name} after unique constraint error.`);
                                throw err;
                            }
                        } else {
                            // Re-throw other creation errors
                            console.error(`Other creation error for ${note.name}:`, err);
                            throw err;
                        }
                    }
                } else {
                    // Existing note, update it
                    console.log(`Attempting to update note: ${note.name}, ID: ${note.id}`);
                    await updateImportantNote(note.id, { name: note.name, content: note.content });
                    console.log(`Successfully updated note: ${note.name}, ID: ${note.id}`);
                }
            });
            await Promise.all(savePromises);
            console.log('All save promises resolved successfully. Showing success toast.');
            showToast(t('notes_updated_successfully'), 'success');
            // Re-fetch notes to get actual IDs for newly created ones
            const data = await getImportantNotes();
            const fetchedNotes = data.results;
            const reconciledNotes = EXPECTED_NOTE_NAMES.map(expectedName => {
                const existingNote = fetchedNotes.find(note => note.name === expectedName);
                if (existingNote) {
                    return existingNote;
                } else {
                    return { id: null, name: expectedName, content: '' };
                }
            });
            setNotes(reconciledNotes);

        } catch (err) {
            console.error('Error caught in handleSave:', err);
            setError(err.message);
            showToast(t('error_updating_notes'), 'error');
        } finally {
            console.log('handleSave finished. Setting saving to false.');
            setSaving(false);
        }
    };

    if (loading) {
        return <div>{t('loading_notes')}...</div>;
    }

    if (error) {
        return <div className="text-red-500">{t('error_loading_notes')}: {error}</div>;
    }

    return (
        <div className="p-4 bg-white shadow-md rounded-lg">
            <h2 className="text-2xl font-bold mb-4">{t('manage_important_notes')}</h2>
            <div className="space-y-4">
                {notes.map(note => (
                    <div key={note.id || note.name}> {/* Use note.name as key if id is null */}
                        <label htmlFor={`note-${note.name}`} className="block text-sm font-medium text-gray-700 capitalize">
                            {t('note_' + note.name)}
                        </label>
                        <textarea
                            id={`note-${note.name}`}
                            rows="4"
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            value={note.content}
                            onChange={(e) => handleChange(note.id || note.name, e.target.value)}
                            dir="rtl"
                        />
                    </div>
                ))}
            </div>
            <div className="mt-6">
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-blue-300"
                >
                    {saving ? t('saving') : t('save_changes')}
                </button>
            </div>
        </div>
    );
};

export default ImportantNotesManagement;
